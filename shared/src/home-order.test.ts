import { expect, test } from "vitest";
import { homeOrder, idleDaysOf, type HomeFacts } from "./home-order";

const ALL: HomeFacts = {
  split: { isVoted: false },
  loves: { isHeard: false },
  day: { isHeard: false },
  mixes: {},
  friends: { nb: 1 },
  group: {},
  artist: {},
  like: {},
  clearest: {},
  idleDays: 0.1,
  isWeekDone: false,
};

test("the four most useful, with what is there to discover between them and at the end", () => {
  expect(homeOrder(ALL)).toEqual(["group", "split", "day", "artist", "loves", "like"]);
  expect(homeOrder({ ...ALL, group: undefined, friends: undefined })).toEqual(["day", "mixes", "split", "artist", "loves", "like"]);
});

test("the friends' duel never follows my own, unless there is nothing else", () => {
  expect(homeOrder({ ...ALL, group: undefined })[0]).toBe("day");
  expect(homeOrder({ split: { isVoted: false }, idleDays: 0, isWeekDone: false })).toEqual(["split"]);
});

test("what I did goes down", () => {
  const order = homeOrder({ ...ALL, split: { isVoted: true }, loves: { isHeard: true }, day: { isHeard: true } });
  expect(order).not.toContain("split");
  expect(order.slice(0, 3)).toEqual(["group", "mixes", "friends"]);
});

test("rows of covers are kept apart as long as something fits between them", () => {
  const order = homeOrder({ mixes: {}, artist: {}, like: {}, clearest: {}, idleDays: 0, isWeekDone: true });
  expect(order).toEqual(["artist", "clearest", "mixes", "like"]);
});

test("someone who comes back finds a mix first", () => {
  expect(homeOrder({ ...ALL, idleDays: 10 })[0]).toBe("mixes");
  expect(idleDaysOf([{ last_duel_at: "2026-12-01T00:00:00Z" }, { last_duel_at: null }], Date.parse("2026-12-11T00:00:00Z"))).toBe(10);
  expect(idleDaysOf([])).toBe(0);
});
