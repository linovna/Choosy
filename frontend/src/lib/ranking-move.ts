import type { PlacedTrack, RankingMove } from "@/lib/api";

/** A track of the ranking, and where it stands in the row: 0 in the middle, under 0 on the left. */
export interface Step extends PlacedTrack {
  from: number;
  to: number;
}

/**
 * The move of an answer that took the place of the `first` one, told since before both. Erasing a duel computes the others again:
 * the server no longer knows the ranking as it was, but had told it with the first answer.
 */
export function sinceBefore(first: RankingMove, move: RankingMove): RankingMove {
  const known = new Map(first.around.map((placed) => [placed.track.track_id, placed]));
  return {
    ...move,
    around: move.around.map((placed) => {
      const { place_before, rating_before } = known.get(placed.track.track_id) ?? placed;
      return { ...placed, place_before, rating_before };
    }),
  };
}

const between = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

/**
 * The row of the ranking around the track that moved, which ends in the middle. `reach`: how many are seen whole on each side;
 * one more comes out, half hidden. The `other` one of the duel is always seen: far away, it takes the last place of its side.
 */
export function stepsOf({ track_id, around }: RankingMove, other: number, reach: number): Step[] {
  const middle = around.find((p) => p.track.track_id === track_id)!.place;
  const away = around.find((p) => p.track.track_id === other)!.place - middle;
  const edge = Math.abs(away) > reach ? Math.sign(away) * reach : null;
  const outside = reach + 1;
  return around.flatMap((placed) => {
    const isFarAway = edge !== null && placed.track.track_id === other;
    const to = isFarAway ? edge : placed.place - middle;
    if (Math.abs(to) > outside || (edge !== null && !isFarAway && to * Math.sign(edge) >= reach)) return [];
    return [{ ...placed, to, from: isFarAway ? edge : between(placed.place_before - middle, outside + 1) }];
  });
}
