import { useEffect, useState } from "react";

/** The duels of the landing page. The songs are chosen by hand: their covers give the page its colours. */

export interface SampleSong {
  title: string;
  artist: string;
  /** Id of the cover on Deezer. */
  cover: string;
  /** How the big cover is framed: without its printed words, or with all of them, and around the face. */
  framing?: string;
}

export const SONGS: SampleSong[] = [
  { title: "Green Light", artist: "Lorde", cover: "0c424dbe627530cd06a6fd408baba3f3", framing: "object-[25%_50%]" },
  { title: "So Easy", artist: "Olivia Dean", cover: "b7aaad0f696b5dbfe7f1ebf2c72346a5", framing: "object-[100%_50%]" },
  { title: "Levitating", artist: "Dua Lipa", cover: "f8364f090ba04f1b19b381ec0390f3e4" },
  { title: "Let It Happen", artist: "Tame Impala", cover: "de5b9b704cd4ec36f8bf49beb3e17ba2", framing: "origin-bottom scale-[1.09]" },
  { title: "One More Time", artist: "Daft Punk", cover: "5718f7c81c27e0b2417e2a4c45224f8a", framing: "scale-90 bg-contain bg-[position:50%_30%] bg-no-repeat object-contain object-[50%_30%]" },
];

export const coverUrl = (song: SampleSong, size: number) =>
  `https://cdn-images.dzcdn.net/images/cover/${song.cover}/${size}x${size}-000000-80-0-0.webp`;

export type Side = 0 | 1;
const opposite = (side: Side): Side => (side === 0 ? 1 : 0);

export interface Duels {
  /** Songs on the left and on the right. */
  pair: [number, number];
  /** The song each one has replaced. */
  replaced: [number | null, number | null];
  winner: Side | null;
  /** The other songs, the next to come first. */
  waiting: number[];
  /** From the best to the last. */
  ranking: number[];
}

export const START: Duels = { pair: [0, 1], replaced: [null, null], winner: null, waiting: [2, 3, 4], ranking: [3, 0, 1, 2, 4] };

/** The winner takes the place just above the loser, unless it is already higher. */
export function answer(duels: Duels, winner: Side): Duels {
  const won = duels.pair[winner];
  const lost = duels.pair[opposite(winner)];
  let { ranking } = duels;
  if (ranking.indexOf(won) > ranking.indexOf(lost)) {
    ranking = ranking.filter((song) => song !== won);
    ranking.splice(ranking.indexOf(lost), 0, won);
  }
  return { ...duels, winner, ranking };
}

/** The winner stays on its side. The song that has waited the longest replaces the loser, which goes to the end of the queue. */
export function next(duels: Duels): Duels {
  if (duels.winner === null) return duels;
  const side = opposite(duels.winner);
  const [challenger, ...rest] = duels.waiting;
  const pair: Duels["pair"] = [...duels.pair];
  const replaced: Duels["replaced"] = [...duels.replaced];
  replaced[side] = pair[side];
  pair[side] = challenger!;
  return { ...duels, pair, replaced, winner: null, waiting: [...rest, replaced[side]!] };
}

/** Duels that play by themselves, to show what the page is about. */
const FILM: Side[] = [1, 0];
const THINKING_MS = 1800;
/** The time for the loser to go dark: the next song comes out of that dark. */
const RESULT_MS = 420;

/** Endless duels. The visitor can answer from the first one; the film only plays until then, and never when `still`. */
export function useSampleDuels(still: boolean) {
  const [duels, setDuels] = useState(START);
  const [played, setPlayed] = useState(0);
  const [taken, setTaken] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const { winner } = duels;

  useEffect(() => {
    if (winner !== null) {
      const timer = setTimeout(() => setDuels(next), RESULT_MS);
      return () => clearTimeout(timer);
    }
    const choice = FILM[played];
    if (taken || still || choice === undefined) return;
    const timer = setTimeout(() => {
      setDuels((d) => answer(d, choice));
      setPlayed(played + 1);
    }, THINKING_MS);
    return () => clearTimeout(timer);
  }, [winner, played, taken, still]);

  return {
    ...duels,
    /** The visitor is about to choose: nothing may change under the pointer. */
    take: () => setTaken(true),
    pick: (side: Side) => {
      setTaken(true);
      setDuels((d) => (d.winner === null ? answer(d, side) : d));
    },
  };
}
