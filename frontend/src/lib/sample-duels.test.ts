import { act, renderHook } from "@testing-library/react";
import { answer, next, START, useSampleDuels, type Side } from "@/lib/sample-duels";

test("the winner stays on its side and moves up, a waiting song replaces the loser", () => {
  const answered = answer(START, 1);
  const [lost, won] = START.pair;
  expect(answered.ranking.indexOf(won)).toBeLessThan(answered.ranking.indexOf(lost));

  const after = next(answered);
  expect(after.pair).toEqual([START.waiting[0], won]);
  expect(after.waiting.at(-1)).toBe(lost);
  expect(after.winner).toBeNull();
});

test("duels never end, and every song comes back", () => {
  let duels = START;
  const seen = new Set<number>();
  for (let i = 0; i < 12; i++) {
    const before = duels.pair;
    duels = next(answer(duels, (i % 2) as Side));
    expect(duels.pair).not.toEqual(before);
    expect([...duels.pair, ...duels.waiting].sort()).toEqual([0, 1, 2, 3, 4]);
    expect([...duels.ranking].sort()).toEqual([0, 1, 2, 3, 4]);
    if (i > 5) duels.pair.forEach((song) => seen.add(song));
  }
  expect(seen.size).toBe(5);
});

describe("on the page", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

  test("the visitor answers from the first duel, which stops the film", () => {
    const { result } = renderHook(() => useSampleDuels(false));
    act(() => result.current.pick(0));
    expect(result.current.winner).toBe(0);
    wait(500);
    expect(result.current).toMatchObject({ pair: [START.pair[0], START.waiting[0]], winner: null });
    wait(20_000);
    expect(result.current.pair).toEqual([START.pair[0], START.waiting[0]]);
  });

  test("the film plays a few duels, then waits", () => {
    const { result } = renderHook(() => useSampleDuels(false));
    for (let i = 0; i < 20; i++) wait(2000);
    const { pair } = result.current;
    expect(pair).not.toEqual(START.pair);
    expect(result.current.winner).toBeNull();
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
