import { renderHook } from "@testing-library/react-native";
import { lessons, useReminder } from "@/duel/lessons";

test("what is chosen on Home confirms nothing: two answers over the whole screen are still to come", () => {
  for (const id of [1, 2, 3, 4]) lessons.chose(id, false);
  expect(lessons.hasRoom()).toBe(false);
  lessons.chose(5, true);
  expect(lessons.hasRoom()).toBe(false);
  lessons.chose(6, true);
  expect(lessons.hasRoom()).toBe(true);
});

/** What is told after each of these duels, if anything is. */
async function play(duels: number, isYoung: boolean, used: Parameters<typeof lessons.answered>[0] = null) {
  const told: string[] = [];
  for (let i = 1; i <= duels; i++) {
    lessons.chose(100 + i, true);
    lessons.answered(used, isYoung);
    const { result, unmount } = await renderHook(() => useReminder());
    if (result.current) told.push(`${result.current} ${i}`);
    await unmount();
    lessons.reminded();
  }
  return told;
}

test("someone new is reminded of what they do not use, one thing at a time and never for ever", async () => {
  expect(await play(60, true)).toEqual(["fast 10", "strong 20", "strong 40"]);
});

test("everyone is, of “Equal” too, but only after many duels without it", async () => {
  // Sixty duels are already behind.
  expect(await play(400, false, "strong")).toEqual(["equal 40", "equal 140"]);
});
