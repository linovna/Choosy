import { RULES } from "@choosy/shared/rules";

/**
 * The calculations of the server for someone who ranks alone, for the figures of "The maths": `rating_service.py`, which
 * `rating-maths.test.ts` compares. Nothing else uses them: the ratings of the app come from the server.
 */

export const BETA = Math.log(10) / 400;

export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

/** For the first track: 2 much better, 1 better, 0 can't choose, -1 worse, -2 much worse. */
export type Answer = -2 | -1 | 0 | 1 | 2;
export const ANSWERS: Answer[] = [2, 1, 0, -1, -2];

/** An answer says between which bounds the gap felt fell. */
function bounds(answer: Answer, strong: number, margin: number): [low: number, high: number] {
  if (answer === 2) return [strong, Infinity];
  if (answer === 1) return [margin, strong];
  if (answer === 0) return [-margin, margin];
  return answer === -1 ? [-strong, -margin] : [-Infinity, -strong];
}

function slopeAndBend(gap: number, answer: Answer, strong: number, margin: number) {
  const [low, high] = bounds(answer, strong, margin);
  const a = sigmoid(BETA * (gap - low));
  const b = sigmoid(BETA * (gap - high));
  return { a, b, slope: BETA * (1 - a - b), bend: BETA ** 2 * (a * (1 - a) + b * (1 - b)) };
}

export function chanceOf(answer: Answer, gap: number, strong: number, margin: number) {
  const { a, b } = slopeAndBend(gap, answer, strong, margin);
  return a - b;
}

/** What an answer teaches on the gap (Fisher), an even duel with a winner only being 1. */
export function information(gap: number, strong = Infinity) {
  const possible: Answer[] = strong === Infinity ? [1, -1] : [2, 1, -1, -2];
  const total = possible.reduce<number>((sum, answer) => {
    const { a, b, slope } = slopeAndBend(gap, answer, strong, 0);
    return sum + (a - b) * slope ** 2;
  }, 0);
  return total / (BETA ** 2 / 4);
}

export interface Duel {
  first: number;
  second: number;
  answer: Answer;
}

export interface Fit {
  /** From the start: 0 is 800. */
  ratings: number[];
  doubts: number[];
  spread: number;
  strongGap: number;
  drawGap: number;
  /** How much an answer given again to the same pair is a mere repeat, from 0 to 1. */
  repeat: number;
}

export const newFit = (tracks: number): Fit => ({
  ratings: Array<number>(tracks).fill(0),
  doubts: Array<number>(tracks).fill(RULES.SPREAD),
  spread: RULES.SPREAD,
  strongGap: RULES.STRONG_GAP,
  drawGap: 0,
  repeat: RULES.REPEAT,
});

/** What each duel of a pair that met this many times counts for. */
export const worth = (meetings: number, repeat: number) => 1 / (1 + (meetings - 1) * repeat);

const pairOf = ({ first, second }: Duel) => `${Math.min(first, second)}-${Math.max(first, second)}`;

const bounded = (step: number, most: number) => Math.max(-most, Math.min(most, step));

/** How strongly a rating this far from the start is held there: Student's law, seen as a normal one whose width adapts. */
export const hold = (away: number, spread: number) =>
  (RULES.TAIL_DEGREES + 1) / (RULES.TAIL_DEGREES + (away / spread) ** 2) / spread ** 2;

/** Every rating from all the duels, starting from the ones already found. */
export function refit(from: Fit, duels: Duel[], sweeps: number = RULES.FULL_SWEEPS): Fit {
  const fit = { ...from, ratings: [...from.ratings], doubts: [...from.doubts] };
  const draws = duels.filter((d) => d.answer === 0).length / (duels.length + RULES.DRAW_WEIGHT);
  fit.drawGap = Math.min((2 * Math.atanh(draws)) / BETA, fit.strongGap / 2);
  const pairs = new Map<string, Duel[]>();
  for (const duel of duels) pairs.set(pairOf(duel), [...(pairs.get(pairOf(duel)) ?? []), duel]);
  for (let sweep = 0; sweep < sweeps; sweep++) {
    const weights = duels.map((duel) => worth(pairs.get(pairOf(duel))!.length, fit.repeat));
    fit.ratings.forEach((_, i) => {
      const held = hold(fit.ratings[i]!, fit.spread);
      let gradient = -held * fit.ratings[i]!;
      let curvature = held;
      for (const [k, { first, second, answer }] of duels.entries()) {
        if (first !== i && second !== i) continue;
        const other = first === i ? second : first;
        const seen = (first === i ? answer : -answer) as Answer;
        const { slope, bend } = slopeAndBend(fit.ratings[i]! - fit.ratings[other]!, seen, fit.strongGap, fit.drawGap);
        gradient += weights[k]! * slope;
        curvature += weights[k]! * bend;
      }
      fit.ratings[i]! += bounded(gradient / curvature, 1 / BETA);
      fit.doubts[i] = Math.sqrt(1 / curvature);
    });
    fit.spread = fitSpread(fit);
    fit.strongGap = fitStrongGap(fit, duels, weights);
    fit.repeat = fitRepeat(fit, pairs);
  }
  return fit;
}

function fitSpread({ ratings, doubts, spread }: Fit) {
  const total = ratings.reduce((sum, rating, i) => sum + hold(rating, spread) * spread ** 2 * (rating ** 2 + doubts[i]! ** 2), 0);
  return Math.sqrt((RULES.SPREAD_WEIGHT * RULES.SPREAD ** 2 + total) / (RULES.SPREAD_WEIGHT + ratings.length));
}

function fitStrongGap({ ratings, strongGap, drawGap }: Fit, duels: Duel[], weights: number[]) {
  const held = 1 / RULES.STRONG_GAP_DOUBT ** 2;
  const strong = strongGap * BETA;
  let score = -Math.log(strongGap / RULES.STRONG_GAP) * held;
  let weight = held;
  for (const [k, { first, second, answer }] of duels.entries()) {
    if (!answer) continue;
    const gap = (ratings[first]! - ratings[second]!) * BETA * Math.sign(answer);
    const far = sigmoid(gap - strong);
    let slope: number, bend: number;
    if (Math.abs(answer) === 2) {
      slope = (far - 1) * strong;
      bend = far * (1 - far) * strong ** 2 - slope;
    } else {
      slope = ((far * (1 - far)) / Math.max(sigmoid(gap - drawGap * BETA) - far, 1e-12)) * strong;
      bend = slope ** 2 + slope * ((1 - 2 * far) * strong - 1);
    }
    score += weights[k]! * slope;
    weight += weights[k]! * Math.max(bend, slope ** 2);
  }
  return strongGap * Math.exp(bounded(score / weight, 0.3));
}

function fitRepeat({ ratings }: Fit, pairs: Map<string, Duel[]>) {
  let seen = RULES.REPEAT * RULES.REPEAT_WEIGHT;
  let most = RULES.REPEAT_WEIGHT;
  for (const all of pairs.values()) {
    const duels = all.filter((duel) => duel.answer);
    if (duels.length < 2) continue;
    const { first, second } = duels[0]!;
    const won = duels.filter((duel) => duel.answer > 0 === (duel.first === first)).length;
    const ways = (n: number) => (n * (n - 1)) / 2;
    const agreed = (ways(won) + ways(duels.length - won)) / ways(duels.length);
    const chance = sigmoid(BETA * (ratings[first]! - ratings[second]!));
    const byLuck = chance ** 2 + (1 - chance) ** 2;
    seen += (duels.length - 1) * (agreed - byLuck);
    most += (duels.length - 1) * (1 - byLuck);
  }
  return Math.max(0, Math.min(1, seen / most));
}

/** For each song, best first: the place of the first song of its group of ties, its own when it is alone. As `tie_groups` on the server. */
export function tiePlaces(songs: { rating: number; doubt: number }[]): number[] {
  const groups = songs.map((song) => [song]);
  for (;;) {
    // What two groups that follow each other would span together, when all their songs are tied.
    const widths = groups.slice(1).map((below, i) => {
      const above = groups[i]!;
      const tied = above.every((a) => below.every((b) => Math.abs(a.rating - b.rating) <= RULES.TIED_WITHIN * Math.hypot(a.doubt, b.doubt)));
      return tied ? above[0]!.rating - below.at(-1)!.rating : Infinity;
    });
    const closest = Math.min(...widths);
    if (closest === Infinity) break;
    const i = widths.indexOf(closest);
    groups.splice(i, 2, [...groups[i]!, ...groups[i + 1]!]);
  }
  return groups.flatMap((group) => group.map(() => songs.indexOf(group[0]!)));
}

/** Chance that a Student variable exceeds t. */
export function studentTail(t: number, freedom: number): number {
  if (t < 0) return 1 - studentTail(-t, freedom);
  if (t === 0) return 0.5;
  // Integrated by Simpson's rule on an angle, where nothing is infinite.
  const angle = Math.atan(Math.sqrt(freedom) / t);
  const steps = 100;
  let total = 0;
  let whole = 0;
  for (let k = 0; k <= steps; k++) {
    const times = k === 0 || k === steps ? 1 : k % 2 ? 4 : 2;
    total += times * Math.sin((angle * k) / steps) ** (freedom - 1);
    whole += times * Math.sin(((Math.PI / 2) * k) / steps) ** (freedom - 1);
  }
  return (total * angle) / (whole * Math.PI);
}

/** How often the first of this many ordinary tracks is this far above the mean of the others, in standard deviations. */
export const rarity = (lead: number, tracks: number) =>
  1 - (1 - studentTail(lead / Math.sqrt(1 + 1 / (tracks - 1)), tracks - 2)) ** tracks;

/** Always the same draws for the same seed (mulberry32). */
export function randomFrom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

export interface Moment {
  /** The ratings of the app, with their doubts, and those of the Elo of chess, from the same duels. */
  fit: Fit;
  elo: number[];
}

export const SIMULATED = { tracks: 12, rounds: 40, spread: 300, step: 32, draw: 30 };

/**
 * Someone with known tastes ranks an album: their ratings after each round, which is one more duel per track on average.
 * They feel the gap with the noise of the model. The duels are chosen as in the app, without the surprises and the dose.
 */
export function simulate(seed: number): { tastes: number[]; moments: Moment[] } {
  const random = randomFrom(seed);
  const { tracks, rounds, spread, step, draw } = SIMULATED;
  const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const drawn = Array.from({ length: tracks }, () => spread * normal());
  const tastes = drawn.map((taste) => taste - mean(drawn));

  const duels: Duel[] = [];
  const played = Array<number>(tracks).fill(0);
  const met = new Map<string, number>();
  const pair = (i: number, j: number) => `${Math.min(i, j)}-${Math.max(i, j)}`;
  const elo = Array<number>(tracks).fill(0);
  const moments: Moment[] = [{ fit: newFit(tracks), elo: [...elo] }];
  while (moments.length <= rounds) {
    let { fit } = moments.at(-1)!;
    for (let k = 0; k < tracks / 2; k++) {
      const lowest = (cost: (i: number) => number, among: number[]) => {
        const costs = among.map((i) => cost(i) + random() * 1e-6);
        return among[costs.indexOf(Math.min(...costs))]!;
      };
      const all = fit.ratings.map((_, i) => i);
      const best = new Set(all.toSorted((i, j) => fit.ratings[j]! - fit.ratings[i]!).slice(0, Math.max(2, Math.floor(tracks * RULES.FAVOURITE_SHARE))));
      const first = lowest((i) => played[i]! / (best.has(i) ? RULES.FAVOURITE_BOOST : 1), all);
      const second = lowest(
        (j) => Math.abs(fit.ratings[first]! - fit.ratings[j]!) + RULES.MEETING_COST * (met.get(pair(first, j)) ?? 0),
        all.filter((j) => j !== first),
      );
      const luck = random();
      const felt = tastes[first]! - tastes[second]! + Math.log(luck / (1 - luck)) / BETA;
      const answer = (Math.abs(felt) < draw ? 0 : Math.sign(felt) * (Math.abs(felt) > RULES.STRONG_GAP ? 2 : 1)) as Answer;
      duels.push({ first, second, answer });
      played[first]!++;
      played[second]!++;
      met.set(pair(first, second), (met.get(pair(first, second)) ?? 0) + 1);
      const move = step * ((Math.sign(answer) + 1) / 2 - sigmoid(BETA * (elo[first]! - elo[second]!)));
      elo[first]! += move;
      elo[second]! -= move;
    }
    fit = refit(fit, duels);
    moments.push({ fit, elo: [...elo] });
  }
  return { tastes, moments };
}

export const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Share of the pairs in the right order, and typical error on a rating once both are centred, in points. */
export function quality(found: number[], tastes: number[]) {
  const centre = mean(found) - mean(tastes);
  let right = 0;
  let pairs = 0;
  for (let i = 0; i < tastes.length; i++)
    for (let j = 0; j < i; j++) {
      pairs++;
      const agree = (found[i]! - found[j]!) * (tastes[i]! - tastes[j]!);
      right += agree > 0 ? 1 : agree === 0 ? 0.5 : 0;
    }
  return { order: right / pairs, error: Math.sqrt(mean(found.map((rating, i) => (rating - centre - tastes[i]!) ** 2))) };
}
