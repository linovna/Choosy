import { useEffect, useState } from "react";
import type { Framing } from "@/lib/seam";

/** The duels of the landing page. The songs are chosen by hand: their covers give the page its colours. */

export interface SampleSong {
  title: string;
  artist: string;
  /** Id of the cover on Deezer. */
  cover: string;
  /** How the big cover is framed: without its printed words, or with all of them, and around the face. */
  framing?: Framing;
  /** Of the picture, 80 by default. Deezer only serves some values. */
  quality?: number;
}

export const SONGS: SampleSong[] = [
  { title: "Green Light", artist: "Lorde", cover: "0c424dbe627530cd06a6fd408baba3f3", framing: { x: 0.25 } },
  { title: "So Easy", artist: "Olivia Dean", cover: "b7aaad0f696b5dbfe7f1ebf2c72346a5", framing: { x: 1, y: 0.12 } },
  { title: "Levitating", artist: "Dua Lipa", cover: "f8364f090ba04f1b19b381ec0390f3e4" },
  { title: "Let It Happen", artist: "Tame Impala", cover: "de5b9b704cd4ec36f8bf49beb3e17ba2", framing: { y: 1, zoom: 1.09 }, quality: 50 },
  { title: "One More Time", artist: "Daft Punk", cover: "5718f7c81c27e0b2417e2a4c45224f8a", framing: { y: 0.3, zoom: 0.9, whole: true } },
];

export type Side = 0 | 1;
const opposite = (side: Side): Side => (side === 0 ? 1 : 0);

export interface Duels {
  /** Songs on the left and on the right. */
  pair: [number, number];
  /** The duel before, on its way out. */
  last: { pair: [number, number]; winner: Side } | null;
  /** The other songs: the next one on the left, the next one on the right, and the one that will wait again. */
  waiting: number[];
  /** From the best to the last. */
  ranking: number[];
}

export const START: Duels = { pair: [0, 1], last: null, waiting: [2, 3, 4], ranking: [3, 0, 1, 2, 4] };

/**
 * The winner takes the place just above the loser, unless it is already higher. Both then make way for another pair. The one
 * after is drawn now, so that its covers are ready: the song that has waited the longest, against one of these two, on
 * either side. In a fixed order, always answering on the same side would soon stop moving the ranking.
 */
export function answer({ pair, waiting, ranking }: Duels, winner: Side, draw = Math.random()): Duels {
  const won = pair[winner];
  const lost = pair[opposite(winner)];
  if (ranking.indexOf(won) > ranking.indexOf(lost)) {
    ranking = ranking.filter((song) => song !== won);
    ranking.splice(ranking.indexOf(lost), 0, won);
  }
  const [left, right, longest] = waiting as [number, number, number];
  // Four equal chances: which of the two comes back, and on which side.
  const chance = Math.floor(draw * 4);
  const [back, out] = chance % 2 ? [won, lost] : [lost, won];
  const next = chance < 2 ? [longest, back] : [back, longest];
  return { pair: [left, right], last: { pair, winner }, waiting: [...next, out], ranking };
}

/** Duels that play by themselves, to show what the page is about. */
const FILM: Side[] = [1, 0];
const THINKING_MS = 2400;

/** Endless duels. The visitor can answer from the first one; the film only plays until then, and never when `still`. */
export function useSampleDuels(still: boolean) {
  const [duels, setDuels] = useState(START);
  const [played, setPlayed] = useState(0);
  const [taken, setTaken] = useState(false);

  useEffect(() => {
    const choice = FILM[played];
    if (taken || still || choice === undefined || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => {
      const draw = Math.random();
      setDuels((d) => answer(d, choice, draw));
      setPlayed(played + 1);
    }, THINKING_MS);
    return () => clearTimeout(timer);
  }, [played, taken, still]);

  return {
    ...duels,
    /** The visitor is about to choose: nothing may change under the pointer. */
    take: () => setTaken(true),
    pick: (side: Side) => {
      setTaken(true);
      const draw = Math.random();
      setDuels((d) => answer(d, side, draw));
    },
  };
}
