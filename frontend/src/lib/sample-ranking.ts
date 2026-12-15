import { useCallback, useEffect, useState } from "react";

const START = 800;
/** K-factor of a track still in placement, as in the app. */
const K = 64;
/** How long a pair is shown before the page answers by itself. */
const ASK_MS = 1900;
/** How long the result stays; shorter for the visitor, who may answer fast. */
const RESULT_MS = 900;
const OWN_RESULT_MS = 500;
/** The page stops answering by itself after this many duels. */
const AUTO_DUELS = 12;

type Pair = readonly [number, number];

export interface SampleRanking {
  ratings: number[];
  played: number[];
  /** Indexes of the two songs compared. */
  pair: Pair;
  /** Set while the result is shown. */
  last: { winner: number; loser: number; gain: number } | null;
  duels: number;
  /** True once the visitor has answered: the ranking is then theirs alone. */
  mine: boolean;
}

/** Least played song first, against the closest rating, never the same pair twice in a row. */
export function nextPair(ratings: number[], played: number[], previous: Pair | null, rng = Math.random): Pair {
  const songs = ratings.map((_, i) => i);
  const best = (from: number[], cost: (i: number) => number) => {
    const lowest = Math.min(...from.map(cost));
    const ties = from.filter((i) => cost(i) === lowest);
    return ties[Math.floor(rng() * ties.length)]!;
  };
  const first = best(songs, (i) => played[i]!);
  const others = songs.filter((i) => i !== first && !(previous?.includes(first) && previous.includes(i)));
  const second = best(others, (i) => Math.abs(ratings[i]! - ratings[first]!));
  return rng() < 0.5 ? [first, second] : [second, first];
}

export function startRanking(count: number): SampleRanking {
  const ratings = Array<number>(count).fill(START);
  const played = Array<number>(count).fill(0);
  return { ratings, played, pair: nextPair(ratings, played, null), last: null, duels: 0, mine: false };
}

export function answer(state: SampleRanking, winner: number, byVisitor: boolean): SampleRanking {
  const { pair } = state;
  const loser = pair[0] === winner ? pair[1] : pair[0];
  // The first answer of the visitor wipes the ones the page made up.
  const from = byVisitor && !state.mine ? startRanking(state.ratings.length) : state;
  const ratings = [...from.ratings];
  const played = [...from.played];
  const gain = K * (1 - 1 / (1 + 10 ** ((ratings[loser]! - ratings[winner]!) / 400)));
  ratings[winner]! += gain;
  ratings[loser]! -= gain;
  played[winner]!++;
  played[loser]!++;
  return { ratings, played, pair, last: { winner, loser, gain }, duels: from.duels + 1, mine: byVisitor };
}

/** Songs from first to last; equal ratings keep the order of the playlist. */
export const ranked = (ratings: number[]) => ratings.map((_, i) => i).sort((a, b) => ratings[b]! - ratings[a]! || a - b);

/**
 * A small ranking that answers its own duels until the visitor takes over.
 * `hold` keeps the current pair in place, so it does not change under the pointer.
 */
export function useSampleRanking(count: number, hold: boolean) {
  const [state, setState] = useState(() => startRanking(count));
  // What the page "prefers" while it plays alone.
  const [taste] = useState(() => Array.from({ length: count }, () => Math.random()));

  useEffect(() => {
    if (state.last) {
      const timer = setTimeout(
        () => setState((s) => ({ ...s, last: null, pair: nextPair(s.ratings, s.played, s.pair) })),
        state.mine ? OWN_RESULT_MS : RESULT_MS,
      );
      return () => clearTimeout(timer);
    }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (hold || still || state.mine || state.duels >= AUTO_DUELS) return;
    const [a, b] = state.pair;
    const timer = setTimeout(() => setState(answer(state, taste[a]! > taste[b]! ? a : b, false)), ASK_MS);
    return () => clearTimeout(timer);
  }, [state, hold, taste]);

  const pick = useCallback((winner: number) => setState((s) => (s.last ? s : answer(s, winner, true))), []);
  return { ...state, pick };
}
