import { ANSWERS, chanceOf, information, newFit, quality, rarity, refit, simulate, studentTail, tiePlaces, type Answer } from "@/lib/rating-maths";

/** What `refit` of `rating_service.py` finds from these duels, then its `student_tail`. */
const DUELS = [[1, 2, -1], [3, 5, 1], [0, 5, 2], [2, 0, -2], [4, 2, -2], [1, 0, -2], [0, 2, 2], [1, 5, 2], [5, 2, -2], [4, 2, -1], [4, 1, -2], [3, 2, -2], [4, 2, -2], [2, 4, 2], [2, 4, -1], [3, 4, 0], [3, 1, -2], [2, 0, -2], [3, 2, 0], [5, 3, -1], [1, 5, 1], [1, 3, 0], [2, 3, 1], [2, 4, -1], [2, 0, -1], [5, 1, -2], [4, 5, 2], [0, 2, 2], [2, 3, -2], [2, 0, -1], [2, 5, -1], [2, 5, 2], [5, 3, -1], [4, 0, -2], [1, 3, 1], [2, 3, 1], [1, 2, 1], [2, 0, -2], [2, 5, 2], [4, 0, -2]] as [number, number, Answer][];
const SERVER = {
  ratings: [467.054, 95.633, 56.917, -76.092, -111.69, -284.085],
  doubts: [142.766, 102.449, 87.393, 93.406, 111.388, 107.4],
  spread: 268.812,
  strongGap: 269.224,
  drawGap: 20.871,
  repeat: 0.2308,
};

test("the figures calculate as the server does", () => {
  const fit = refit(newFit(6), DUELS.map(([first, second, answer]) => ({ first, second, answer })));
  fit.ratings.forEach((rating, i) => expect(rating).toBeCloseTo(SERVER.ratings[i]!, 2));
  fit.doubts.forEach((doubt, i) => expect(doubt).toBeCloseTo(SERVER.doubts[i]!, 2));
  for (const name of ["spread", "strongGap", "drawGap", "repeat"] as const) expect(fit[name]).toBeCloseTo(SERVER[name], 2);
  for (const [t, freedom, tail] of [[0.5, 3, 0.32572398], [2, 10, 0.03669402], [4, 28, 0.0002101]] as const) expect(studentTail(t, freedom)).toBeCloseTo(tail, 6);
});

test("the five answers share all the chances, whatever the gap", () => {
  for (const gap of [-700, 0, 250]) expect(ANSWERS.reduce<number>((sum, answer) => sum + chanceOf(answer, gap, 400, 35), 0)).toBeCloseTo(1);
});

test("what a duel teaches: the figures of docs/ranking/answers.md", () => {
  const rounded = (strong?: number) => [0, 200, 400, 600, 800].map((gap) => Math.round(information(gap, strong) * 100) / 100);
  expect(rounded()).toEqual([1, 0.73, 0.33, 0.12, 0.04]);
  expect(rounded(400)).toEqual([1.15, 1.12, 1.07, 0.74, 0.33]);
});

test("the same lead is rarer in a short list", () => {
  expect(rarity(4, 12)).toBeLessThan(0.05);
  expect(rarity(2.5, 100)).toBeGreaterThan(rarity(2.5, 12));
});

test("the simulated listener is understood, and better than by the Elo of chess", () => {
  const all = Array.from({ length: 20 }, (_, seed) => {
    const { tastes, moments } = simulate(seed);
    return { fit: quality(moments[20]!.fit.ratings, tastes), elo: quality(moments[20]!.elo, tastes) };
  });
  const average = (of: (one: (typeof all)[number]) => number) => all.reduce((sum, one) => sum + of(one), 0) / all.length;
  expect(average((one) => one.fit.order)).toBeGreaterThan(0.88);
  expect(average((one) => one.fit.error)).toBeLessThan(average((one) => one.elo.error) / 1.5);
});

test("the ties are those of the server", () => {
  const song = ([rating, margin]: [number, number]) => ({ rating, doubt: margin / 2 });
  const real: [number, number][] = [[811, 250], [806, 224], [646, 248], [517, 261], [483, 247], [406, 304], [68, 309]];
  expect(tiePlaces(real.map(song))).toEqual([0, 0, 2, 3, 4, 5, 6]);
  expect(tiePlaces(([[1000, 500], [997, 120], [990, 120]] as [number, number][]).map(song))).toEqual([0, 0, 2]);
  expect(tiePlaces([])).toEqual([]);
});
