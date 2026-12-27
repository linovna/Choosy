import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { api, ApiError, type Change, type FinalResult, type MatchupResult, type MixKind, type Pair, type Playlist, type RankedTrack, type RecordName, type Verdict } from "./api";
import type { Destination, Outbox } from "./outbox";
import { withPreviews } from "./previews";
import { finalQuery, playlistQuery, playlistsQuery, tracksQuery } from "./queries";
import { duelsLeft, RECORD_NAMES, recordOf } from "./ranking";
import { sinceBefore } from "./ranking-move";
import { prepareCovers, type DuelTools } from "./use-duel";

/** How many duels wait behind the one on screen. */
const READY = 2;
/** So near a record, in duels, a pause waits for it. */
const NEAR_RECORD = 4;

export type LineDuel = Pair & {
  to: Destination;
  /** Enough for now. Something else is suggested before this duel. */
  isPause: boolean;
  /** A pair may come back, as another duel. */
  id: number;
  /** The song that plays by itself: 0 for the left one. Drawn, since the one heard first may have an advantage (docs/ranking/answers.md). */
  starts: 0 | 1;
  /** Which of its songs can be heard is known. */
  isAudible: boolean;
};

type Found = Omit<LineDuel, "id" | "starts" | "isAudible">;
/** One of the two songs, at random. */
export const drawn = () => (Math.random() < 0.5 ? 0 : 1);
let found = 0;
/** One line at a time asks for duels and hears the answers leave. */
let onScreen: DuelLine | null = null;
const show = (line: DuelLine | null) => void (onScreen = line);

/** Where the duels come from. */
export interface LineSource {
  /** What makes it the same from one screen to the next. */
  name: string;
  /** One more, after those that the device has. */
  next: (onDevice: LineDuel[]) => Promise<Found>;
  /** The one that came with an answer, if it can follow it. */
  following?: (result: MatchupResult | FinalResult) => Found | null;
}

/** One answer of the session. */
export interface LineAnswer {
  duel: LineDuel;
  key: string;
  verdict: Verdict;
  /** Null until the server has it. */
  change: Change | null;
  /** Its ranking around this duel. Null in the final, and until the server has answered. */
  before: Playlist | null;
  after: Playlist | null;
}

export interface LineState {
  /** Undefined while the first one, or the one after a long cut, comes. */
  duel: LineDuel | undefined;
  /** Waits behind it. */
  behind: LineDuel | undefined;
  isPaused: boolean;
  /** The answer just given to `duel`, while its result is on screen. */
  outcome: LineAnswer | null;
  /** Oldest first, skipped ones included: undo goes back through them. */
  answers: LineAnswer[];
  /** A record that an answer earned, until it is celebrated. */
  won: { playlist: Playlist; record: RecordName } | null;
  /** Why there is no duel. */
  error: Error | null;
}

export const EMPTY: LineState = { duel: undefined, behind: undefined, isPaused: false, outcome: null, answers: [], won: null, error: null };

export const asText = ({ track_a, track_b }: Pair) => `${track_a.track.track_id}-${track_b.track.track_id}`;

/** Whichever song is first. */
export const isSameDuel = (one: Pair, other: Pair) => asText(one) === asText(other) || asText(one) === asText({ track_a: other.track_b, track_b: other.track_a });

const rankOf = (playlist: Playlist) => RECORD_NAMES.indexOf(recordOf(playlist).record!);

/** What a line asks to the app it runs in. */
export interface LineTools extends Pick<DuelTools, "player" | "prepareCover" | "findPreview" | "showError"> {
  client: QueryClient;
  outbox: Outbox;
}

/**
 * The duels of a screen, in line: one on screen, the next ones ready behind, and the answers that leave without anyone waiting
 * for them. The screen says when a result has been seen (`goOn`).
 */
export class DuelLine {
  readonly source: LineSource;
  private tools: LineTools;
  private state = EMPTY;
  /** The first one is on screen. */
  private duels: LineDuel[] = [];
  private listeners = new Set<() => void>();
  private isAsking = false;
  /** One asks to go on: the pause of this duel is over. */
  private accepted = new WeakSet<LineDuel>();
  /** The side heard first, by duel: one that undo brings back was already heard. */
  private firstHeard = new Map<number, "A" | "B">();
  private ends: (() => void)[] = [];
  private retry: ReturnType<typeof setTimeout> | undefined;

  constructor(source: LineSource, tools: LineTools) {
    this.source = source;
    this.tools = tools;
  }

  get = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  private set(change: Partial<LineState>) {
    const [duel, behind] = this.duels;
    this.state = { ...this.state, ...change, duel, behind, isPaused: !!duel?.isPause && !this.accepted.has(duel) };
    this.listeners.forEach((listener) => listener());
  }

  /** The duels for `to` that nobody has answered yet. */
  waiting = (to: Destination) =>
    // The one with its result on screen is among the answers.
    this.duels.slice(this.state.outcome ? 1 : 0).filter((duel) => (to === "final" || duel.to === "final" ? to === duel.to : to.playlist_id === duel.to.playlist_id));

  /** The server must not choose them again. */
  waitingFor = (to: Destination) => this.waiting(to).map(asText);

  /**
   * `goOn`: one has just chosen to continue after a pause, elsewhere than here. What it returns closes this opening: when another
   * screen has opened a line meanwhile, this one or another, it does nothing.
   */
  open(goOn = false): () => void {
    onScreen?.close();
    show(this);
    const { player, outbox } = this.tools;
    outbox.ahead(this.waitingFor);
    this.ends = [
      outbox.subscribe({ saved: this.saved, undone: () => void this.fill(), refused: this.refused }),
      player.subscribe(() => {
        const { duel } = this.state;
        const playing = player.getPlayingTrackId();
        const side = playing === duel?.track_a.track.track_id ? "A" : playing === duel?.track_b.track.track_id ? "B" : undefined;
        if (duel && side && !this.firstHeard.has(duel.id)) this.firstHeard.set(duel.id, side);
      }),
    ];
    this.goesOn = goOn;
    if (goOn && this.duels[0]) this.accepted.add(this.duels[0]);
    this.set({ outcome: null });
    void this.fill();
    const { ends } = this;
    return () => {
      if (this.ends === ends) this.close();
    };
  }
  private goesOn = false;

  /** The answers go on leaving, and the duels wait for the next opening. */
  close() {
    if (!this.isOpen) return;
    if (onScreen === this) show(null);
    if (this.state.outcome) this.goOn();
    this.ends.forEach((end) => end());
    this.ends = [];
    clearTimeout(this.retry);
    this.tools.player.stop();
    this.tools.outbox.ahead(() => []);
    refreshOnceSaved(this.tools);
  }

  private get isOpen() {
    return this.ends.length > 0;
  }

  /** A duel seen elsewhere, on the home screen of the phone, comes before those that wait. Not once it is answered. */
  first(duel: Omit<Found, "isPause">) {
    this.goOn();
    if (this.state.answers.some((answer) => isSameDuel(answer.duel, duel))) return;
    this.duels = this.duels.filter((waiting) => !isSameDuel(waiting, duel));
    this.add({ ...duel, isPause: false }, true);
  }

  private add(next: Found, isFirst = false) {
    const duel: LineDuel = { ...next, id: found++, starts: drawn(), isAudible: !!next.track_a.track.preview_url && !!next.track_b.track.preview_url };
    if (this.goesOn) this.accepted.add(duel);
    this.goesOn = false;
    if (isFirst) this.duels.unshift(duel);
    else this.duels.push(duel);
    void prepareCovers(duel, this.tools.prepareCover).catch(() => undefined);
    this.findPreviews(duel);
    this.set({ error: null });
  }

  /** Asked before its turn comes to be heard. */
  private findPreviews(duel: LineDuel) {
    if (duel.isAudible) return;
    void withPreviews(duel, this.tools.findPreview)
      .catch(() => duel)
      .then((known) => {
        const at = this.duels.indexOf(duel);
        if (at < 0) return;
        const audible = { ...known, isAudible: true };
        if (this.accepted.has(duel)) this.accepted.add(audible);
        this.duels[at] = audible;
        this.set({});
      });
  }

  /** Asks for what is missing. While answers are leaving, the next duels come with them. */
  private fill = async () => {
    if (!this.isOpen || this.isAsking || !this.tools.outbox.isEmpty || this.duels.length > READY + (this.state.outcome ? 1 : 0)) return;
    clearTimeout(this.retry);
    this.isAsking = true;
    try {
      const duel = await this.source.next(this.state.outcome ? this.duels.slice(1) : this.duels);
      // Another line may be on screen by now.
      if (this.isOpen) this.add(duel);
    } catch (error) {
      const isFinal = error instanceof ApiError && error.status >= 400 && error.status < 500;
      if (this.duels.length === 0) this.set({ error: error instanceof Error ? error : new Error("No duel") });
      if (!isFinal && this.isOpen) this.retry = setTimeout(() => void this.fill(), 3000);
      return;
    } finally {
      this.isAsking = false;
    }
    void this.fill();
  };

  /** The first duel, there before the screen that will show it. If it does not come, the screen asks again and says why. */
  prepare = async () => {
    if (this.isOpen || this.isAsking || this.duels.length > 0 || !this.tools.outbox.isEmpty) return;
    this.isAsking = true;
    try {
      this.add(await this.source.next([]));
    } catch {
      // Nobody is waiting for it.
    } finally {
      this.isAsking = false;
    }
    void this.fill();
  };

  tryAgain = () => {
    this.set({ error: null });
    this.tools.outbox.wake();
    void this.fill();
  };

  keepGoing = () => {
    if (this.duels[0]) this.accepted.add(this.duels[0]);
    this.set({});
  };

  celebrated = () => this.set({ won: null });

  decide = (verdict: Verdict) => {
    const { duel, outcome, isPaused } = this.state;
    if (!duel || outcome || isPaused) return;
    const { player, outbox } = this.tools;
    if (!isChosenHeard(player, duel, verdict)) player.stop();
    const answer = { to: duel.to, track_a_id: duel.track_a.track.track_id, track_b_id: duel.track_b.track.track_id, result: verdict, first_heard: this.firstHeard.get(duel.id) };
    // Before the key is known, the answer may leave: what the line has must be right by then.
    const given: LineAnswer = { duel, key: "", verdict, change: null, before: null, after: null };
    this.state = { ...this.state, outcome: given };
    given.key = outbox.add(answer);
    this.set({ outcome: given, answers: [...this.state.answers, given] });
    if (verdict === "S") this.goOn();
  };

  /** The answer on screen becomes "much better". False when it cannot. */
  insist = () => {
    const { outcome } = this.state;
    const strong = outcome?.verdict === "A" ? "A+" : outcome?.verdict === "B" ? "B+" : null;
    if (!outcome || !strong) return false;
    const { duel } = outcome;
    const answer = { to: duel.to, track_a_id: duel.track_a.track.track_id, track_b_id: duel.track_b.track.track_id, result: strong, first_heard: this.firstHeard.get(duel.id) } as const;
    const key = this.tools.outbox.change(outcome.key, strong, answer);
    this.replace(outcome.key, { key, verdict: strong });
    return true;
  };

  /** The result has been seen: the next duel comes on screen. */
  goOn = () => {
    const { outcome } = this.state;
    if (!outcome) return;
    this.duels.shift();
    if (outcome.verdict === "S") {
      // Heard a moment ago and set aside: not again in the next one, as long as there is another.
      const skipped = new Set(asText(outcome.duel).split("-"));
      const others = this.duels.filter((duel) => !asText(duel).split("-").some((id) => skipped.has(id)));
      if (others.length > 0) this.duels = others;
    }
    // The song that is heard may be the one that starts the next duel: it goes on.
    const { player } = this.tools;
    const [next] = this.duels;
    const goesOn = next && !next.isPause && player.getPlayingTrackId() === (next.starts ? next.track_b : next.track_a).track.track_id;
    if (!goesOn) player.stop();
    this.set({ outcome: null });
    void this.fill();
  };

  /** Takes back the last answer, and brings its duel back on screen. */
  undo = () => {
    const last = this.state.answers.at(-1);
    if (!last) return null;
    this.tools.player.stop();
    this.tools.outbox.undo(last.key, last.duel.to);
    if (this.state.outcome) this.duels.shift();
    const duel = { ...last.duel, isPause: false, id: found++ };
    const heard = this.firstHeard.get(last.duel.id);
    if (heard) this.firstHeard.set(duel.id, heard);
    this.duels.unshift(duel);
    this.findPreviews(duel);
    this.showUndone(last);
    this.set({ outcome: null, answers: this.state.answers.slice(0, -1), won: null });
    return last;
  };

  /** Another session, whose answers cannot be undone. */
  restart = () => this.set({ answers: [], won: null });

  /** The figures of its ranking go back to what they were. */
  private showUndone({ before, change, duel }: LineAnswer) {
    const { client } = this.tools;
    if (duel.to === "final") return;
    if (before) showFigures(client, before);
    if (change) showRatings(client, duel, change, "before", -1);
  }

  private replace(key: string, change: Partial<LineAnswer>) {
    const { answers, outcome } = this.state;
    const put = (answer: LineAnswer) => (answer.key === key ? { ...answer, ...change } : answer);
    this.set({ answers: answers.map(put), outcome: outcome && put(outcome) });
  }

  private saved: NonNullable<Parameters<Outbox["subscribe"]>[0]["saved"]> = (key, result, { to }) => {
    const { client } = this.tools;
    const { next, ...changed } = result;
    const answer = this.state.answers.find((a) => a.key === key);
    const change = answer?.change ? sinceFirst(answer.change, changed) : changed;
    if (to !== "final") {
      const { nb_comparisons, placement_progress, nb_rounds, record_progress } = result as MatchupResult;
      const before = answer?.before ?? client.getQueryData(playlistQuery(to.playlist_id).queryKey) ?? null;
      const figures = nb_comparisons != null && placement_progress != null && nb_rounds != null && record_progress != null ? { nb_comparisons, placement_progress, nb_rounds, record_progress } : {};
      const after = before && { ...before, ...figures };
      if (after) showFigures(client, after);
      if (answer) showRatings(client, answer.duel, change, "after", answer.change ? 0 : 1);
      if (answer) this.replace(key, { change, before, after });
      const { record } = after ? recordOf(after) : {};
      if (answer && before && after && record && rankOf(after) > rankOf(before)) this.set({ won: { playlist: after, record } });
    } else {
      const { progress } = result as FinalResult;
      client.setQueryData(finalQuery.queryKey, (final) => final && { ...final, progress });
      if (answer) this.replace(key, { change });
    }
    // Another answer waits: what comes with it is chosen later, so better.
    const following = next && this.tools.outbox.isEmpty && !this.isAsking && this.source.following?.(result);
    const isKnown = following && this.duels.some((duel) => asText(duel) === asText(following));
    if (following && !isKnown && this.duels.length <= READY + (this.state.outcome ? 1 : 0)) this.add(following);
    void this.fill();
  };

  private refused: NonNullable<Parameters<Outbox["subscribe"]>[0]["refused"]> = (key, error) => {
    const answers = this.state.answers.filter((answer) => answer.key !== key);
    // Of another screen, or an undo: the message is enough.
    if (answers.length < this.state.answers.length) this.set({ answers });
    this.tools.showError(error.message);
    void this.fill();
  };
}

/** The song chosen goes on while its result shows; the other one stops at once. */
export const isChosenHeard = (player: Pick<LineTools["player"], "getPlayingTrackId">, { track_a, track_b }: Pair, verdict: Verdict) =>
  player.getPlayingTrackId() === (verdict.startsWith("A") ? track_a : verdict.startsWith("B") ? track_b : undefined)?.track.track_id;

/** What an answer changed when it took the place of the `first` one, since before both. */
function sinceFirst(first: Change, change: Change): Change {
  const { rating_a_before, rating_b_before, move } = first;
  return { ...change, rating_a_before, rating_b_before, move: change.move && move ? sinceBefore(move, change.move) : change.move };
}

/** On every page that shows them, without asking for them again. */
function showFigures(client: QueryClient, { playlist_id, nb_comparisons, placement_progress, nb_rounds, record_progress }: Playlist) {
  const put = (shown: Playlist) => (shown.playlist_id === playlist_id ? { ...shown, nb_comparisons, placement_progress, nb_rounds, record_progress } : shown);
  client.setQueryData(playlistQuery(playlist_id).queryKey, (shown) => shown && put(shown));
  client.setQueryData(playlistsQuery.queryKey, (shown) => shown?.map(put));
}

/** Of the two songs, which played `more` duels. Those of the others may have moved too, which is seen once the duels are over. */
function showRatings(client: QueryClient, duel: LineDuel, change: Change, when: "before" | "after", more: number) {
  if (duel.to === "final" || change.result === "S") return;
  const ratings = new Map([
    [duel.track_a.track.track_id, change[`rating_a_${when}`]],
    [duel.track_b.track.track_id, change[`rating_b_${when}`]],
  ]);
  const put = (row: RankedTrack): RankedTrack => {
    const elo_rating = ratings.get(row.track.track_id);
    return elo_rating === undefined ? row : { ...row, elo_rating, matches_played: Math.max(0, row.matches_played + more) };
  };
  client.setQueryData(tracksQuery(duel.to.playlist_id).queryKey, (rows) => rows?.map(put).sort((a, b) => b.elo_rating - a.elo_rating));
}

/** What any duel puts out of date. The pages behind stay on screen: they ask again once, when the last answer has arrived. */
const CHANGED: QueryKey[] = [["playlists"], ["profile"], finalQuery.queryKey, ["friend-tastes"], ["taste-map"], ["skins"], ["suggestions"]];

function refreshOnceSaved({ client, outbox }: LineTools) {
  const refresh = () => {
    if (!outbox.isEmpty) return;
    end();
    for (const queryKey of CHANGED) void client.invalidateQueries({ queryKey });
  };
  const end = outbox.subscribe({ saved: refresh, undone: refresh, refused: refresh });
  refresh();
}

/** What the cards need of a line: the duels may also come from elsewhere than a ranking. */
export type Answerable = Pick<DuelLine, "get" | "subscribe" | "goOn" | "decide" | "insist">;

export const useLine = (line: Pick<DuelLine, "get" | "subscribe">) => useSyncExternalStore(line.subscribe, line.get);

/** A record so near that a pause would only delay it. */
export function isNearRecord(playlist: Playlist | undefined) {
  const left = playlist ? duelsLeft(playlist) : 0;
  return left > 0 && left <= NEAR_RECORD;
}

export const rankingLine = (playlistId: number): LineSource => ({
  name: `ranking-${playlistId}`,
  next: async (onDevice) => {
    const { dose_done, ...pair } = await api.nextMatchup(playlistId, onDevice.map(asText));
    return { ...pair, to: { playlist_id: playlistId }, isPause: dose_done };
  },
  following: (result) => {
    const { next } = result as MatchupResult;
    return next && { ...next, to: { playlist_id: playlistId }, isPause: next.dose_done };
  },
});

/** `tellKinds`: told of the mixes there is enough music for. */
export const mixLine = (kind: MixKind, tellKinds: (kinds: MixKind[]) => void): LineSource => ({
  name: `mix-${kind}`,
  next: async (onDevice) => {
    const waiting = onDevice.map((duel) => `${duel.to === "final" ? 0 : duel.to.playlist_id}-${asText(duel)}`);
    const { kinds, playlist_id, track_a, track_b } = await api.nextInMix(kind, undefined, waiting);
    tellKinds(kinds);
    // A mix has its own end, not that of the rankings it goes through.
    return { track_a, track_b, to: { playlist_id }, isPause: false };
  },
});

export const finalLine = (): LineSource => ({
  name: "final",
  next: async (onDevice) => {
    const { is_over, ...pair } = await api.nextFinalDuel(onDevice.map(asText));
    return { ...pair, to: "final", isPause: is_over };
  },
  following: (result) => {
    const { next } = result as FinalResult;
    return next && { ...next, to: "final", isPause: next.is_over };
  },
});
