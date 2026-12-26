import { MOODS } from "@choosy/shared/mascot";
import { moodsInTurn } from "@/home/the-end";

jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));

test("touching the eyes shows every mood before one comes back, and never the same twice in a row", () => {
  const next = moodsInTurn();
  const played = Array.from({ length: 200 }, next);
  expect(new Set(played.slice(0, MOODS.length)).size).toBe(MOODS.length);
  played.forEach((mood, i) => expect(mood).not.toBe(played[i - 1]));
});
