import { expect, test } from "vitest";
import { closeFrom, crowd, drawMap, kept, pulls, smallWorld, solve, walk } from "@/lib/taste-maths";

/** From `taste_model.py` and `taste_map.py`, with a caution of 1. */
const SERVER = {known: [[0.207, 0.493, 0.198], [-0.782, 0.543, 0.268], [-0.322, 0.349, 0.219], [0.176, 0.017, 0.328], [-0.442, -0.098, -0.289], [0.359, 0.024, -0.175], [-0.469, -0.154, 0.005]], told: [[0.5, null, -1.2, null, 0.7, null, null], [null, 1.1, null, -0.4, null, -0.7, 0.2]], solved: [[-0.26691, 0.40693, -0.25244], [-0.87713, 0.46598, 0.37454]], people: [[-0.0867, 0.4069, 0.3165, -0.8525], [-0.9661, -0.0894, -0.2159, 0.1093], [0.0894, 0.871, -0.4574, -0.1553], [0.8877, 0.281, 0.2882, -0.2234], [-0.7983, 0.0811, 0.0528, -0.5945], [-0.5828, -0.0615, -0.8059, -0.0838], [0.1213, 0.0452, -0.6434, 0.7545], [0.6147, 0.2213, -0.5644, 0.5047], [-0.2891, 0.5068, -0.6178, 0.5271], [-0.0156, -0.9689, -0.2435, 0.042], [0.1797, -0.6469, -0.7294, 0.1315], [-0.2471, 0.1247, 0.4021, -0.8728]], close: 0.57156, pull: [0.0, 0.001025, 0.006615, 0.017823, 0.016861, 0.000695, 7.7e-05, 0.000205, 0.000299, 0.000502, 0.000169, 0.046523]};

test("a vector is the one the server finds", () => {
  const found = solve(SERVER.told, SERVER.known, 1);
  found.flat().forEach((value, i) => expect(value).toBeCloseTo(SERVER.solved.flat()[i]!, 3));
});

test("who shares a taste, and who attracts whom on the map, are the server's", () => {
  expect(closeFrom(SERVER.people)).toBeCloseTo(SERVER.close, 3);
  pulls(SERVER.people)[0]!.forEach((value, i) => expect(value).toBeCloseTo(SERVER.pull[i]!, 4));
});

test("the calculation guesses the opinions nobody gave", () => {
  const { turns } = smallWorld();
  expect(turns.at(-1)!.right).toBeGreaterThan(0.75);
});

test("the map brings neighbours back together", () => {
  const { people } = crowd();
  const moments = drawMap(people);
  expect(kept(people, moments.at(-1)!)).toBeGreaterThan(kept(people, moments[0]!) + 0.1);
});

test("the search reaches the closest person without looking at everyone", () => {
  const { spots, target, path } = walk();
  const far = spots.map(([x, y]) => Math.hypot(x - target[0], y - target[1]));
  expect(far[path.at(-1)!.at]).toBe(Math.min(...far));
  expect(path.at(-1)!.seen).toBeLessThan(spots.length / 3);
});
