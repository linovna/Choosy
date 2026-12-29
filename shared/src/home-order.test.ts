import { expect, test } from "vitest";
import { homeOrder, homeOrderSoFar, idleDaysOf, type HomeFacts } from "./home-order";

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

test("all that has something to say, the most useful first, with the rows of covers between the others", () => {
  expect(homeOrder(ALL)).toEqual(["group", "split", "day", "loves", "like", "friends", "mixes", "clearest", "artist"]);
});

test("the friends' duel never follows my own, unless there is nothing else", () => {
  expect(homeOrder({ ...ALL, group: undefined })[0]).toBe("day");
  expect(homeOrder({ split: { isVoted: false }, idleDays: 0, isWeekDone: false })).toEqual(["split"]);
});

test("what I did goes down", () => {
  const order = homeOrder({ ...ALL, split: { isVoted: true }, loves: { isHeard: true }, day: { isHeard: true } });
  expect(order.slice(0, 3)).toEqual(["group", "friends", "like"]);
  expect(order.indexOf("split")).toBeGreaterThan(order.indexOf("loves"));
});

test("rows of covers are kept apart as long as something fits between them", () => {
  const order = homeOrder({ mixes: {}, artist: {}, like: {}, clearest: {}, idleDays: 0, isWeekDone: true });
  expect(order).toEqual(["like", "clearest", "mixes", "artist"]);
});

test("what one might like is above the mixes, and they are above the artist, whatever the day", () => {
  for (const idleDays of [0, 3, 10])
    for (const isWeekDone of [true, false])
      expect(homeOrder({ ...ALL, idleDays, isWeekDone }).filter((part) => ["like", "mixes", "artist"].includes(part))).toEqual(["like", "mixes", "artist"]);
});

test("someone who comes back finds something new first", () => {
  expect(homeOrder({ ...ALL, idleDays: 10 })[0]).toBe("like");
  expect(idleDaysOf([{ last_duel_at: "2026-12-01T00:00:00Z" }, { last_duel_at: null }], Date.parse("2026-12-11T00:00:00Z"))).toBe(10);
  expect(idleDaysOf([])).toBe(0);
});

test("what comes late goes under what is already there, and moves nothing", () => {
  const facts = { idleDays: 0, isWeekDone: false };
  const first = homeOrderSoFar({ ...facts, friends: { nb: 1 }, mixes: {} });
  expect(first).toEqual(["friends", "mixes"]);
  expect(homeOrderSoFar({ ...facts, friends: { nb: 1 }, mixes: {}, group: {}, split: { isVoted: false }, artist: {} }, first)).toEqual(["friends", "mixes", "group", "split", "artist"]);
  // What has nothing left to say keeps its place: the page draws nothing there.
  expect(homeOrder({ ...facts, day: { isHeard: false } }, first)).toEqual(["friends", "mixes", "day"]);
});

test("the friends' duel waits as long as something may still come above it", () => {
  const facts = { split: { isVoted: false }, idleDays: 0, isWeekDone: false };
  expect(homeOrderSoFar(facts)).toEqual([]);
  expect(homeOrderSoFar({ ...facts, clearest: {} })).toEqual(["clearest", "split"]);
});
