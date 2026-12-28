import { act, renderHook } from "@testing-library/react";
import { answer, START, useSampleDuels, type Side } from "@/lib/sample-duels";

test("the winner moves up, then both songs make way for another pair", () => {
  const [lost, won] = START.pair;
  const after = answer(START, 1, 0);
  expect(after.ranking.indexOf(won)).toBeLessThan(after.ranking.indexOf(lost));
  expect(after.pair).toEqual(START.waiting.slice(0, 2));
  expect(after.waiting).toEqual([START.waiting[2], lost, won]);
  expect(after.last).toEqual({ pair: START.pair, winner: 1 });
});

test("duels never end, and every song comes back", () => {
  let duels = START;
  const seen = new Set<number>();
  for (let i = 0; i < 12; i++) {
    const before = duels.pair;
    duels = answer(duels, (i % 2) as Side);
    for (const song of before) expect(duels.pair).not.toContain(song);
    expect([...duels.pair, ...duels.waiting].sort()).toEqual([0, 1, 2, 3, 4]);
    expect([...duels.ranking].sort()).toEqual([0, 1, 2, 3, 4]);
    if (i > 5) duels.pair.forEach((song) => seen.add(song));
  }
  expect(seen.size).toBe(5);
});

test.each<Side>([0, 1])("the ranking keeps moving when every answer is on side %i", (side) => {
  // The same draws at each run.
  let seed = 7;
  const draw = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let duels = START;
  let moves = 0;
  for (let i = 0; i < 400; i++) {
    const { ranking } = duels;
    duels = answer(duels, side, draw());
    if (duels.ranking.join() !== ranking.join()) moves++;
  }
  expect(moves).toBeGreaterThan(100);
});

describe("on the page", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

  test("the visitor answers from the first duel, which stops the film", () => {
    const { result } = renderHook(() => useSampleDuels(false));
    act(() => result.current.pick(0));
    expect(result.current).toMatchObject({ pair: START.waiting.slice(0, 2), last: { winner: 0 } });
    wait(20_000);
    expect(result.current.pair).toEqual(START.waiting.slice(0, 2));
  });

  test("the film plays a few duels, then waits", () => {
    const { result } = renderHook(() => useSampleDuels(false));
    for (let i = 0; i < 20; i++) wait(3000);
    const { pair } = result.current;
    expect(pair).not.toEqual(START.pair);
    wait(20_000);
    expect(result.current.pair).toEqual(pair);
  });

  test("nothing changes once the visitor is about to choose", () => {
    const { result } = renderHook(() => useSampleDuels(false));
    act(() => result.current.take());
    wait(20_000);
    expect(result.current).toMatchObject(START);
  });
});
