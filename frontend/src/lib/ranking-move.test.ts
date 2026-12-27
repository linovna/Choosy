import { sinceBefore, stepsOf } from "@choosy/shared/ranking-move";
import { move } from "@/test/render";

const seen = (steps: ReturnType<typeof stepsOf>) => steps.map(({ track, from, to }) => [track.track_id, from, to]);

test("the track that moved ends in the middle, and those it passed step aside", () => {
  const climb = move(5, [
    [1, 1, 1, 900, 900],
    [5, 4, 2, 820, 880],
    [2, 2, 3, 870, 870],
    [3, 3, 4, 850, 850],
    [6, 5, 5, 800, 760],
  ]);
  expect(seen(stepsOf(climb, 6, 2))).toEqual([[1, -1, -1], [5, 2, 0], [2, 0, 1], [3, 1, 2]].filter(([id]) => id !== 3).concat([[6, 2, 2]]));
});

test("the other track of the duel is seen even when it is far away, and so is a long climb", () => {
  const far = move(5, [
    [4, 9, 10, 700, 700],
    [5, 40, 11, 500, 690],
    [6, 10, 12, 680, 680],
    [7, 11, 13, 670, 670],
    [8, 60, 63, 300, 250],
  ]);
  expect(seen(stepsOf(far, 8, 1))).toEqual([[4, -2, -1], [5, 3, 0], [8, 1, 1]]);
});

test("an answer made stronger tells the move since before the first one", () => {
  const first = move(5, [
    [5, 3, 2, 800, 830],
    [6, 2, 3, 810, 790],
  ]);
  const second = move(5, [
    [5, 4, 1, 800, 900],
    [7, 1, 2, 850, 850],
    [6, 1, 3, 812, 760],
  ]);
  expect(sinceBefore(first, second).around.map((p) => [p.track.track_id, p.place_before, p.place, p.rating_before, p.elo_rating])).toEqual([
    [5, 3, 1, 800, 900],
    [7, 1, 2, 850, 850],
    [6, 2, 3, 810, 760],
  ]);
});
