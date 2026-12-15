import { useEffect, useState } from "react";

const STEP_MS = 1800;
/** K-factor of a track still in placement, as in the app. */
const K = 64;

export interface SampleRanking {
  ratings: number[];
  /** The last duel: the winner just overtook the loser. */
  duel: { winner: number; loser: number } | null;
}

/** Close ratings, in the order of the playlist. */
export const startRanking = (count: number): SampleRanking => ({
  ratings: Array.from({ length: count }, (_, i) => 832 - i * 16),
  duel: null,
});

/** Songs from first to last. */
export const ranked = (ratings: number[]) => ratings.map((_, i) => i).sort((a, b) => ratings[b]! - ratings[a]! || a - b);

/** A song beats one placed just above it and overtakes it, so each step moves the ranking. */
export function nextStep({ ratings, duel }: SampleRanking, rng = Math.random): SampleRanking {
  const previous = duel?.winner;
  const order = ranked(ratings);
  const gap = (place: number) => ratings[order[place - 1]!]! - ratings[order[place]!]!;
  const places = order.map((_, place) => place).slice(1);
  // An upset moves each side by K / 2 at least: below K, the winner always passes.
  const close = places.filter((place) => gap(place) < K && order[place] !== previous && order[place - 1] !== previous);
  const pool = close.length ? close : [places.reduce((best, place) => (gap(place) < gap(best) ? place : best))];
  const place = pool[Math.floor(rng() * pool.length)]!;

  const winner = order[place]!;
  const loser = order[place - 1]!;
  const gain = K * (1 - 1 / (1 + 10 ** (gap(place) / 400)));
  const next = [...ratings];
  next[winner]! += gain;
  next[loser]! -= gain;
  return { ratings: next, duel: { winner, loser } };
}

/** A small ranking that keeps sorting itself, unless the visitor asked for less motion. */
export function useSampleRanking(count: number) {
  const [state, setState] = useState(() => startRanking(count));
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setState((s) => nextStep(s)), STEP_MS);
    return () => clearInterval(timer);
  }, []);
  return state;
}
