/** Two tracks this far apart: the best one wins about three duels out of four. Less than that must not look like a gulf. */
const MIN_SPAN = 200;
const STEPS = [50, 100, 200, 500, 1000];

export interface RatingScale {
  /** 0 at the bottom of the chart, 1 at the top. Linear: twice the difference is twice the height. */
  place: (rating: number) => number;
  /** The rating at that height. */
  at: (height: number) => number;
  /** Round ratings to draw a line at, four or five at most. */
  ticks: number[];
}

/** A scale that fits these ratings, at least one. */
export function ratingScale(ratings: number[]): RatingScale {
  const low = Math.min(...ratings);
  const high = Math.max(...ratings);
  const span = Math.max(high - low, MIN_SPAN);
  const bottom = (low + high - span) / 2;
  const step = STEPS.find((s) => span / s <= 4) ?? Math.ceil(span / 4000) * 1000;
  const first = Math.ceil(bottom / step) * step;
  return {
    place: (rating) => (rating - bottom) / span,
    at: (height) => bottom + height * span,
    ticks: Array.from({ length: Math.floor((bottom + span - first) / step) + 1 }, (_, i) => first + i * step),
  };
}
