import { mean, quality, SIMULATED, simulate } from "@/lib/rating-maths";
import { paintAll } from "@/lib/taste-map-pictures";
import { closeFrom, crowd, dot, drawMap } from "@/lib/taste-maths";

/** Long calculations, which would freeze the page for a second or more on a phone. Called through `inBackground` only. */

/** Steps of the drawing of the map between two moments that are kept. */
const EVERY = 10;

/** The made-up crowd of the page on tastes, from a first look to its map. */
function tastes() {
  const { families, people } = crowd();
  const close = closeFrom(people);
  const alike = people.map((a, i) => people.map((b, j) => i !== j && dot(a, b) > close));
  const company = alike.map((row) => row.filter(Boolean).length / (people.length - 1));
  /** From the most common taste to the rarest. */
  const ranked = people.map((_, i) => i).toSorted((a, b) => company[b]! - company[a]!);
  return { families, people, every: EVERY, moments: drawMap(people, EVERY), alike, company, ranked };
}

/** The mean error of both readings of the same duels, after each round, for that many simulated listeners. */
function learning(listeners: number) {
  const all = Array.from({ length: listeners }, (_, i) => simulate(i + 1));
  const errors = (reading: "choosy" | "elo") =>
    Array.from({ length: SIMULATED.rounds + 1 }, (_, round) =>
      mean(all.map(({ moments, tastes }) => quality(reading === "elo" ? moments[round]!.elo : moments[round]!.fit.ratings, tastes).error)),
    );
  return { choosy: errors("choosy"), elo: errors("elo") };
}

export const jobs = { tastes, learning, tasteMap: paintAll };
export type Jobs = typeof jobs;
