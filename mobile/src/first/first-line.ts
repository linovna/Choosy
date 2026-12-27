import type { Contender, Verdict } from "@choosy/shared/api";
import { coverUrl } from "@choosy/shared/cover-size";
import { drawn, EMPTY, isChosenHeard, type Answerable, type LineDuel, type LineState } from "@choosy/shared/duel-line";
import { withPreviews } from "@choosy/shared/previews";
import { previewFromDeezer } from "@/device/deezer-preview";
import { player } from "@/device/player";
import { coverImage } from "@/duel/covers";

/** On Deezer, as is its album, which is among those offered next. */
interface FirstSong {
  id: number;
  title: string;
  artist: string;
  album: number;
  cover: string;
}

/** Songs that nearly everyone has an opinion about, of every age: chosen by hand, two by two. */
const DUELS: [FirstSong, FirstSong][] = [
  [
    { id: 1124841682, title: "Levitating", artist: "Dua Lipa", album: 182811182, cover: "f8364f090ba04f1b19b381ec0390f3e4" },
    { id: 3135553, title: "One More Time", artist: "Daft Punk", album: 302127, cover: "5718f7c81c27e0b2417e2a4c45224f8a" },
  ],
  [
    { id: 831313, title: "Billie Jean", artist: "Michael Jackson", album: 96126, cover: "f01e09ceb8ad1e96707c1b4aadb5911b" },
    { id: 908604612, title: "Blinding Lights", artist: "The Weeknd", album: 137217782, cover: "fd00ebd6d30d7253f813dba3bb1c66a9" },
  ],
  [
    { id: 69879250, title: "Papaoutai", artist: "Stromae", album: 6851659, cover: "914db9146f330d0a2969d157872da5eb" },
    { id: 2801558052, title: "Birds of a Feather", artist: "Billie Eilish", album: 586786102, cover: "5d284b31cb9ddeb1a0c79aede5a94e1c" },
  ],
];

const contender = ({ id, title, artist, cover }: FirstSong): Contender => ({
  track: { track_id: id, title, artist, album: "", duration_sec: 0, preview_url: null, cover_url: coverUrl({ cover }, 500) },
  elo_rating: 0,
  matches_played: 0,
});

/** All of them can be heard: when Deezer says nothing, the network has only just woken up. */
async function heard(duel: LineDuel, tries = 3): Promise<LineDuel> {
  const known = await withPreviews(duel, previewFromDeezer);
  if (tries === 1 || known.track_a.track.preview_url || known.track_b.track.preview_url) return known;
  await new Promise((resolve) => setTimeout(resolve, 1000));
  return heard(duel, tries - 1);
}

/** The duels of the first opening: before an account, and before anything is asked of our server. They are not kept. */
export class FirstLine implements Answerable {
  private state: LineState = EMPTY;
  private duels: LineDuel[] = DUELS.map(([a, b], id) => ({ track_a: contender(a), track_b: contender(b), to: { playlist_id: 0 }, isPause: false, id, starts: drawn(), isAudible: false }));
  private listeners = new Set<() => void>();
  /** The albums of the songs chosen, the last one first. */
  readonly liked: number[] = [];

  constructor() {
    this.set({});
    this.duels.forEach((duel, i) => {
      void Promise.all([duel.track_a, duel.track_b].map(({ track }) => coverImage(track.cover_url!))).catch(() => undefined);
      void heard(duel).then((known) => {
        this.duels = this.duels.map((d) => (d.id === i ? { ...known, isAudible: true } : d));
        this.set({});
      });
    });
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

  decide = (verdict: Verdict) => {
    const { duel, outcome } = this.state;
    if (!duel || outcome) return;
    if (!isChosenHeard(player, duel, verdict)) player.stop();
    const side = verdict.startsWith("A") ? 0 : verdict.startsWith("B") ? 1 : null;
    if (side !== null) this.liked.unshift(DUELS[duel.id]![side].album);
    this.set({ outcome: { duel, key: String(duel.id), verdict, change: null, before: null, after: null } });
  };
  insist = () => {
    const { outcome } = this.state;
    if (outcome?.verdict !== "A" && outcome?.verdict !== "B") return false;
    this.set({ outcome: { ...outcome, verdict: `${outcome.verdict}+` } });
    return true;
  };
  goOn = () => {
    if (!this.state.outcome) return;
    player.stop();
    this.duels = this.duels.slice(1);
    this.set({ outcome: null });
  };
}
