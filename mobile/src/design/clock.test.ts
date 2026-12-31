import { onClock, swing } from "@/design/clock";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("one clock draws for all, thirty times a second, and stops with the last one", () => {
  const [one, other] = [jest.fn(), jest.fn()];
  const ends = [onClock(one), onClock(other)];
  expect(jest.getTimerCount()).toBe(1);
  jest.advanceTimersByTime(1000);
  expect(one).toHaveBeenCalledTimes(30);
  ends[0]!();
  jest.advanceTimersByTime(330);
  expect(one).toHaveBeenCalledTimes(30);
  expect(other).toHaveBeenCalledTimes(40);
  ends[1]!();
  expect(jest.getTimerCount()).toBe(0);
});

test("a swing goes there and back", () => {
  expect([-50, 0, 260, 520, 780, 1040].map((ms) => swing(ms, 520))).toEqual([0, 0, 0.5, 1, 0.5, 0]);
});
