import type { RankedTrack, RatingHistory } from "./api";

/**
 * An SVG path, one unit per duel across and 0 to 1 down. Its angles are rounded, through every rating and never past one:
 * between two duels, it stays between their ratings (monotone cubic).
 */
export function curvePath(curve: number[], duels: number[], place: (rating: number) => number): string {
  const points = curve.map((rating, i) => ({ x: duels[i]!, y: 1 - place(rating) }));
  const slopes = points.slice(1).map((to, i) => (to.y - points[i]!.y) / (to.x - points[i]!.x));
  // Flat at a peak, a hollow, and both ends.
  const tilt = (i: number) => {
    const [before = 0, after = 0] = [slopes[i - 1], slopes[i]];
    return before * after > 0 ? (2 * before * after) / (before + after) : 0;
  };
  const at = (x: number, y: number) => `${+x.toFixed(2)} ${y.toFixed(4)}`;
  return points
    .map((to, i) => {
      if (i === 0) return `M${at(to.x, to.y)}`;
      const from = points[i - 1]!;
      const third = (to.x - from.x) / 3;
      return `C${at(from.x + third, from.y + third * tilt(i - 1))} ${at(to.x - third, to.y - third * tilt(i))} ${at(to.x, to.y)}`;
    })
    .join("");
}

/** The moment closest to that many duels. */
export function closestMoment(duels: number[], played: number): number {
  return duels.reduce((best, duel, i) => (Math.abs(duel - played) < Math.abs(duels[best]! - played) ? i : best), 0);
}

/** The track whose rating is the closest to this one at that moment, if any is within `reach`. */
export function closestTrack(ratings: RatingHistory["ratings"], moment: number, rating: number, reach: number): number | null {
  let closest: number | null = null;
  for (const [id, curve] of Object.entries(ratings)) {
    const away = Math.abs((curve[moment] ?? Infinity) - rating);
    if (away <= reach) {
      closest = Number(id);
      reach = away;
    }
  }
  return closest;
}

/** The best rated track at that moment, among `ids`; the first of them when several are level. */
export function leaderAt(ratings: RatingHistory["ratings"], ids: number[], moment: number): number | null {
  let leader: number | null = null;
  let best = -Infinity;
  for (const id of ids) {
    const rating = ratings[id]?.[moment] ?? -Infinity;
    if (rating > best) [leader, best] = [id, rating];
  }
  return leader;
}

/** The tracks in the order they were ranked at that moment. Level ones are in the order of the music, as on the server; those without any duel come last. */
export function orderAt<T extends Pick<RankedTrack, "position" | "track">>(tracks: T[], ratings: RatingHistory["ratings"], moment: number): T[] {
  const at = ({ track }: T) => (moment === 0 ? 0 : (ratings[track.track_id]?.[moment] ?? -Infinity));
  // Two without a rating: their difference would not be a number.
  return [...tracks].sort((a, b) => (at(a) === at(b) ? a.position - b.position : at(b) - at(a)));
}

/** Moves labels apart, along an axis from 0 to 1, as little as needed. Gives their places in the order received. */
export function spread(places: number[], gap: number): number[] {
  const order = places.map((_, i) => i).sort((a, b) => places[a]! - places[b]!);
  const placed = [...places];
  order.forEach((label, i) => {
    if (i > 0) placed[label] = Math.max(placed[label]!, placed[order[i - 1]!]! + gap);
  });
  // Those pushed out of the top come back down, and push the others in turn.
  order.reverse().forEach((label, i) => {
    placed[label] = Math.min(placed[label]!, i > 0 ? placed[order[i - 1]!]! - gap : 1);
  });
  return placed;
}

/** Round numbers of duels to write under the chart, four to six of them. */
export function duelTicks(total: number): number[] {
  const unit = 10 ** Math.floor(Math.log10(total));
  const step = [0.2, 0.25, 0.5, 1, 2].map((s) => s * unit).find((s) => Number.isInteger(s) && total / s <= 5) ?? 1;
  return Array.from({ length: Math.floor(total / step) + 1 }, (_, i) => i * step);
}

/** The tracks drawn in colour, each with its colour for as long as it is drawn. */
export type Drawn = ReadonlyMap<number, number>;

/** Adds a track, or takes it off. It takes the first free colour, or that of the oldest one when none is. */
export function toggleDrawn(drawn: Drawn, trackId: number, colours: number): Drawn {
  const next = new Map(drawn);
  if (next.delete(trackId)) return next;
  const [oldest] = next;
  if (next.size >= colours && oldest) next.delete(oldest[0]);
  const used = new Set(next.values());
  const free = Array.from({ length: colours }, (_, i) => i).find((colour) => !used.has(colour)) ?? 0;
  return next.set(trackId, free);
}
