import { expect, test } from "vitest";
import { isIdeaWelcome, keepIdeaMemory } from "./feedback";

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1000 * DAY;
const ago = (days: number) => NOW - days * DAY;

test("an idea is asked for after real use, rarely, and long after an answer", () => {
  const never = { askedAt: 0, settledAt: 0 };
  expect(isIdeaWelcome(never, 99, NOW)).toBe(false);
  expect(isIdeaWelcome(never, 100, NOW)).toBe(true);
  expect(isIdeaWelcome({ askedAt: ago(29), settledAt: 0 }, 500, NOW)).toBe(false);
  expect(isIdeaWelcome({ askedAt: ago(30), settledAt: 0 }, 500, NOW)).toBe(true);
  expect(isIdeaWelcome({ askedAt: ago(89), settledAt: ago(89) }, 500, NOW)).toBe(false);
  expect(isIdeaWelcome({ askedAt: ago(90), settledAt: ago(90) }, 500, NOW)).toBe(true);
});

test("what was asked and answered is kept on the device, and what cannot be read counts as never", () => {
  let kept: string | null = "not json";
  const store = { read: () => kept, write: (text: string) => void (kept = text) };
  const memory = keepIdeaMemory(store);
  expect(memory.get()).toEqual({ askedAt: 0, settledAt: 0 });
  memory.asked();
  memory.settled();
  expect(keepIdeaMemory(store).get()).toEqual(memory.get());
  expect(memory.get().settledAt).toBeGreaterThan(0);
});
