import type { Contender, Verdict } from "@choosy/shared/api";
import { drawn, EMPTY, isChosenHeard, type Answerable, type LineAnswer, type LineDuel, type LineState } from "@choosy/shared/duel-line";
import { previewFromDeezer } from "@/device/deezer-preview";
import { player } from "@/device/player";
import { coverImage } from "@/duel/covers";
import { FIRST_SONGS } from "@/first/songs";

/** Two by two, from `FIRST_SONGS`, again and again: one stays on a step as long as one likes. */
const PAIRS = [[2, 3], [0, 1], [4, 2], [3, 1], [0, 4]] as const;
/** Far from the duels that count: the result of one of them must not be taken for that of another. */
let made = 1_000_000;

const contender = ({ id, title, artist, cover }: (typeof FIRST_SONGS)[number]): Contender => ({
  track: { track_id: id, title, artist, album: "", duration_sec: 0, preview_url: null, cover_url: cover },
  elo_rating: 0,
  matches_played: 0,
});

/** The practice duels, between songs that everyone knows: nothing is asked of our server, and nothing is kept. */
export class PracticeLine implements Answerable {
  private state: LineState = EMPTY;
  private duels: LineDuel[] = [];
  private next = 0;
  private previews = new Map<number, string | null>();
  private listeners = new Set<() => void>();

  constructor() {
    this.fill();
    this.set({});
    for (const { id, cover } of FIRST_SONGS) {
      if (cover) void coverImage(cover).catch(() => undefined);
      void previewFromDeezer(id).then((url) => {
        this.previews.set(id, url || null);
        this.duels = this.duels.map((duel) => this.audible(duel));
        this.set({});
      });
    }
  }

  get = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  private set(change: Partial<LineState>) {
    const [duel, behind] = this.duels;
    this.state = { ...this.state, ...change, duel, behind };
    this.listeners.forEach((listener) => listener());
  }

  private audible(duel: LineDuel): LineDuel {
    const ids = [duel.track_a.track.track_id, duel.track_b.track.track_id];
    if (duel.isAudible || !ids.every((id) => this.previews.has(id))) return duel;
    const heard = (side: Contender) => ({ ...side, track: { ...side.track, preview_url: this.previews.get(side.track.track_id) ?? null } });
    return { ...duel, track_a: heard(duel.track_a), track_b: heard(duel.track_b), isAudible: true };
  }

  private fill() {
    while (this.duels.length < 3) {
      const [a, b] = PAIRS[this.next++ % PAIRS.length]!;
      this.duels.push(this.audible({ track_a: contender(FIRST_SONGS[a]!), track_b: contender(FIRST_SONGS[b]!), to: { playlist_id: 0 }, isPause: false, id: made++, starts: drawn(), isAudible: false }));
    }
  }

  decide = (verdict: Verdict) => {
    const { duel, outcome, answers } = this.state;
    if (!duel || outcome) return;
    if (!isChosenHeard(player, duel, verdict)) player.stop();
    const given: LineAnswer = { duel, key: String(duel.id), verdict, change: null, before: null, after: null };
    this.set({ outcome: given, answers: [...answers, given] });
    if (verdict === "S") this.goOn();
  };

  goOn = () => {
    if (!this.state.outcome) return;
    this.duels.shift();
    this.fill();
    player.stop();
    this.set({ outcome: null });
  };

  undo = () => {
    const last = this.state.answers.at(-1);
    if (!last) return;
    player.stop();
    if (this.state.outcome) this.duels.shift();
    this.duels.unshift({ ...last.duel, id: made++ });
    this.set({ outcome: null, answers: this.state.answers.slice(0, -1) });
  };
}
