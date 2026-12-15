import { answer, nextPair, ranked, startRanking } from "@/lib/sample-ranking";

test("the winner climbs and the points come from the loser", () => {
  const start = { ...startRanking(4), pair: [3, 0] as const };
  const after = answer(start, 3, false);
  expect(after.ratings).toEqual([768, 800, 800, 832]);
  expect(ranked(after.ratings)).toEqual([3, 1, 2, 0]);
});

test("the first answer of the visitor wipes the ones the page made up", () => {
  const demo = answer({ ...startRanking(4), pair: [3, 0] }, 3, false);
  const mine = answer({ ...demo, last: null, pair: [1, 3] }, 1, true);
  expect(mine).toMatchObject({ ratings: [800, 832, 800, 768], duels: 1, mine: true });
});

test("the same pair never comes twice in a row", () => {
  for (let i = 0; i < 200; i++) {
    const pair = nextPair([800, 800, 800, 800], [0, 0, 1, 1], [0, 1]);
    expect([...pair].sort()).not.toEqual([0, 1]);
    expect(pair[0]).not.toBe(pair[1]);
  }
});
