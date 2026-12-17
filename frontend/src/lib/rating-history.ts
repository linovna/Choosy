import type { RatingHistory } from "@/lib/api";

type Curve = (number | null)[];

/**
 * An SVG path, one unit per duel across and 0 to 1 down. Its angles are rounded, through every rating and never past one:
 * between two duels, it stays between their ratings (monotone cubic).
 */
export function curvePath(curve: Curve, duels: number[], place: (rating: number) => number): string {
  const points = curve.flatMap((rating, i) => (rating === null ? [] : [{ x: duels[i]!, y: 1 - place(rating) }]));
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

/** A history is long once most of its tracks have started within this first share of it. */
const EARLY = 0.2;
const MOST = 0.8;

/**
 * What the chart shows of a history. A long one starts once its tracks have all played twice, as if that were the beginning;
 * those that came later still start on their way. A short one starts with the first track that has, and each joins in turn.
 */
export function shownPart({ duels, dates, ratings }: RatingHistory): RatingHistory & { isLong: boolean } {
  const total = duels.at(-1) ?? 0;
  const starts = Object.values(ratings).map((curve) => curve.findIndex((rating) => rating !== null));
  const first = Math.min(...starts.map((i) => duels[i] ?? total));
  const early = starts.filter((i) => (duels[i] ?? total) <= first + (total - first) * EARLY);
  const isLong = early.length >= starts.length * MOST && total > first;
  const from = isLong ? Math.max(...early) : 0;
  return {
    duels: duels.slice(from),
    dates: dates.slice(from),
    ratings: Object.fromEntries(Object.entries(ratings).map(([id, curve]) => [id, curve.slice(from)])),
    isLong,
  };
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

/** Round numbers of duels to write under the chart, about five of them. */
export function duelTicks(from: number, total: number): number[] {
  const width = total - from;
  const unit = 10 ** Math.floor(Math.log10(width));
  const step = [0.2, 0.25, 0.5, 1, 2].map((s) => s * unit).find((s) => Number.isInteger(s) && width / s <= 5) ?? 1;
  const first = Math.ceil(from / step);
  return Array.from({ length: Math.floor(total / step) - first + 1 }, (_, i) => (first + i) * step);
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
