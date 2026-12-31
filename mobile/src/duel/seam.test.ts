import { sideAt } from "@/duel/seam";

const at = (x: number, y: number, duelId: number) => sideAt({ x, y }, { size: 100, height: 80, duelId });

test("a touch belongs to the cover that is under it, whichever way the seam leans", () => {
  // Top right to bottom left: the first song has more of the top.
  expect([at(60, 2, 0), at(60, 78, 0), at(40, 2, 0), at(40, 78, 0)]).toEqual([0, 1, 0, 1]);
  expect([at(60, 2, 1), at(60, 78, 1), at(40, 2, 1), at(40, 78, 1)]).toEqual([1, 0, 1, 0]);
  expect([at(49, 40, 0), at(51, 40, 0)]).toEqual([0, 1]);
});
