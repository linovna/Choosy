import { useQuery } from "@tanstack/react-query";
import { useMemo, useSyncExternalStore } from "react";
import { api, type Change, type MixKind, type MixMatchup, type MixSummary, type Pair, type Playlist, type RecordName, type Track } from "./api";
import { phrase, type Phrase } from "./i18n";
import { playlistQuery, playlistsQuery, toRankQuery } from "./queries";
import { RECORD_NAMES, recordOf } from "./ranking";
import { prepareCovers, showProgress, undoInPlaylist, type DuelSource, type DuelTools } from "./use-duel";

/** Duels before the recap. */
export const MIX_DUELS = 30;

export const MIXES: Record<MixKind, { name: Phrase; about: Phrase }> = {
  classic: { name: phrase("Your mix"), about: phrase("Mostly what you rank these days") },
  records: { name: phrase("Almost a record"), about: phrase("Those closest to their next record") },
  forgotten: { name: phrase("Forgotten"), about: phrase("Left alone for a while") },
  new: { name: phrase("Something new"), about: phrase("Music you have hardly ranked yet") },
};
export const MIX_KINDS = Object.keys(MIXES) as MixKind[];

/** A mix to offer, with the few rankings whose covers show it. */
export interface MixOffer {
  kind: MixKind;
  music: Playlist[];
}

/** The mixes there is enough music for: the server chooses (`backend/app/services/mix_service.py`). None until it has answered. */
export function useMixes(): MixOffer[] {
  const mixes = useQuery(toRankQuery).data?.mixes;
  const { data: playlists } = useQuery(playlistsQuery);
  return useMemo(() => offersOf(mixes ?? [], playlists ?? []), [mixes, playlists]);
}

/** A ranking just deleted or archived may still be in a mix, and one just added not be in the list yet. */
export function offersOf(mixes: MixSummary[], playlists: Playlist[]): MixOffer[] {
  const known = new Map(playlists.filter((p) => !p.is_archived).map((p) => [p.playlist_id, p]));
  return mixes.map(({ kind, playlist_ids }) => ({ kind, music: playlist_ids.flatMap((id) => known.get(id) ?? []) })).filter(({ music }) => music.length > 1);
}

/** One answer of the session. `before` and `after`: its ranking around this duel. */
export interface MixAnswer {
  duel: Pair;
  change: Change;
  before: Playlist;
  after: Playlist;
}

export interface MixState {
  /** Oldest first, skipped ones included: undo goes back through them. */
  answers: MixAnswer[];
  /** Those with enough music, as far as is known. */
  kinds: MixKind[];
  /** A record that the last answer earned, until it is celebrated. */
  won: { playlist: Playlist; record: RecordName } | null;
}

const EMPTY: MixState = { answers: [], kinds: ["classic"], won: null };

/** The answers that count: a skipped duel changes nothing. */
export const playedIn = ({ answers }: MixState) => answers.filter(({ change }) => change.result !== "S");

const rankOf = (playlist: Playlist) => RECORD_NAMES.indexOf(recordOf(playlist).record!);

/** A session, which goes on when the kind of mix changes. */
export function createMix({ prepareCover }: Pick<DuelTools, "prepareCover">) {
  let state = EMPTY;
  const listeners = new Set<() => void>();
  const set = (change: Partial<MixState>) => {
    state = { ...state, ...change };
    listeners.forEach((listener) => listener());
  };
  const isOver = () => playedIn(state).length >= MIX_DUELS;

  return {
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** Another session. The answers of this one can still be undone. */
    restart: () => set({ answers: [], won: null }),
    celebrated: () => set({ won: null }),
    source(kind: MixKind): DuelSource {
      /** The next duel comes from another ranking, whatever the answer: found while one listens, it does not wait for Deezer then. */
      let ahead: Promise<MixMatchup> | undefined;
      const askAhead = (onScreen: number) => {
        ahead = api.nextInMix(kind, onScreen);
        ahead.then((duel) => prepareCovers(duel, prepareCover)).catch(() => undefined);
      };
      return {
        queryKey: ["mix-duel", kind],
        async next() {
          const found = await ahead?.catch(() => undefined);
          const { kinds, ...duel } = found ?? (await api.nextInMix(kind));
          askAhead(duel.playlist_id);
          set({ kinds });
          return { ...duel, isPause: isOver() };
        },
        async answer(client, answer, duel) {
          const playlist_id = duel.playlist_id!;
          const replaced = state.answers.find((a) => a.change.comparison_id === answer.replaces);
          // Shown above the pair: known by now, unless one answers very fast.
          const before = replaced?.before ?? (await client.ensureQueryData(playlistQuery(playlist_id)));
          const { nb_comparisons, placement_progress, nb_rounds, record_progress, ...change } = await api.submitResult({ playlist_id, ...answer });
          showProgress(client, playlist_id, { nb_comparisons, placement_progress, nb_rounds, record_progress });
          const after =
            nb_comparisons != null && placement_progress != null && nb_rounds != null && record_progress != null ? { ...before, nb_comparisons, placement_progress, nb_rounds, record_progress } : before;
          const { record } = recordOf(after);
          set({
            answers: [...state.answers.filter((a) => a !== replaced), { duel, change, before, after }],
            won: record && rankOf(after) > rankOf(before) ? { playlist: after, record } : null,
          });
          return { change, next: null };
        },
        async undo(client, comparisonId) {
          await undoInPlaylist(client, comparisonId);
          ahead = undefined;
          const undone = state.answers.find((a) => a.change.comparison_id === comparisonId);
          if (!undone) return;
          const { nb_comparisons, placement_progress, nb_rounds, record_progress, playlist_id } = undone.before;
          askAhead(playlist_id);
          // The next answer is measured from there.
          client.setQueryData(playlistQuery(playlist_id).queryKey, (shown) => shown && { ...shown, nb_comparisons, placement_progress, nb_rounds, record_progress });
          set({ answers: state.answers.filter((a) => a !== undone), won: null });
        },
      };
    },
  };
}

export type Mix = ReturnType<typeof createMix>;

export const useMix = (mix: Mix) => useSyncExternalStore(mix.subscribe, mix.get);

export interface MixRanking {
  before: Playlist;
  after: Playlist;
  duels: number;
  /** Earned during the session. */
  record: RecordName | undefined;
}

export interface Riser {
  track: Track;
  playlist: Playlist;
  gain: number;
}

/** What a session changed: its rankings, those with a new record first, and the songs that rose most. */
export function recapOf(answers: MixAnswer[]): { rankings: MixRanking[]; risers: Riser[] } {
  const rankings = new Map<number, MixRanking>();
  const risers = new Map<string, Riser>();
  for (const { duel, change, before, after } of answers) {
    const id = after.playlist_id;
    const first = rankings.get(id)?.before ?? before;
    rankings.set(id, {
      before: first,
      after,
      duels: (rankings.get(id)?.duels ?? 0) + 1,
      record: rankOf(after) > rankOf(first) ? recordOf(after).record : undefined,
    });
    for (const [{ track }, gain] of [
      [duel.track_a, change.rating_a_after - change.rating_a_before],
      [duel.track_b, change.rating_b_after - change.rating_b_before],
    ] as const) {
      // The same song has a rating in each ranking.
      const key = `${id}-${track.track_id}`;
      risers.set(key, { track, playlist: after, gain: (risers.get(key)?.gain ?? 0) + gain });
    }
  }
  return {
    rankings: [...rankings.values()].sort((a, b) => Number(!!b.record) - Number(!!a.record) || b.duels - a.duels),
    risers: [...risers.values()].filter(({ gain }) => Math.round(gain) > 0).sort((a, b) => b.gain - a.gain).slice(0, 3),
  };
}
