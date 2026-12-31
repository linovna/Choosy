import type { RankedTrack, RatingHistory } from "./api";

/** What draws a line: a path of a canvas, or the text of one. */
interface Pen {
  moveTo: (x: number, y: number) => void;
  cubicTo: (x1: number, y1: number, x2: number, y2: number, x: number, y: number) => void;
}

/**
 * One unit per duel across and 0 to 1 down. Its angles are rounded, through every rating and never past one:
 * between two duels, it stays between their ratings (monotone cubic).
 */
export function drawCurve(pen: Pen, curve: number[], duels: number[], place: (rating: number) => number) {
  // One pass and nothing kept: a playlist may have thousands of curves.
  let [x, y] = [duels[0]!, 1 - place(curve[0]!)];
  pen.moveTo(x, y);
  let tilt = 0;
  for (let i = 1; i < curve.length; i++) {
    const [toX, toY] = [duels[i]!, 1 - place(curve[i]!)];
    const slope = (toY - y) / (toX - x);
    const after = i + 1 < curve.length ? (1 - place(curve[i + 1]!) - toY) / (duels[i + 1]! - toX) : 0;
    // Flat at a peak, a hollow, and both ends.
    const next = slope * after > 0 ? (2 * slope * after) / (slope + after) : 0;
    const third = (toX - x) / 3;
    pen.cubicTo(x + third, y + third * tilt, toX - third, toY - third * next, toX, toY);
    [x, y, tilt] = [toX, toY, next];
  }
}

/** The same, as an SVG path. */
export function curvePath(curve: number[], duels: number[], place: (rating: number) => number): string {
  const at = (x: number, y: number) => `${+x.toFixed(2)} ${y.toFixed(4)}`;
  let path = "";
  drawCurve({ moveTo: (x, y) => (path += `M${at(x, y)}`), cubicTo: (a, b, c, d, x, y) => (path += `C${at(a, b)} ${at(c, d)} ${at(x, y)}`) }, curve, duels, place);
  return path;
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
  return tracks
    .map((track) => ({ track, at: at(track) }))
    .sort((a, b) => (a.at === b.at ? a.track.position - b.track.position : b.at - a.at))
    .map(({ track }) => track);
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
