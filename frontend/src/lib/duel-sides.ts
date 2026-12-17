import type { Pair, Verdict } from "@/lib/api";

export type Side = "A" | "B";

/** The side of the preferred track, if there is one. */
export function sideOf(verdict: Verdict): Side | null {
  return verdict === "A" || verdict === "A+" ? "A" : verdict === "B" || verdict === "B+" ? "B" : null;
}

/** Two tracks of one album: nothing but the title and the sound tells them apart. */
export function haveSameCover({ track_a, track_b }: Pair) {
  return track_a.track.cover_url !== null && track_a.track.cover_url === track_b.track.cover_url;
}
