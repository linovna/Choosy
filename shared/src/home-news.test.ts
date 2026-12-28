import { beforeEach, expect, test } from "vitest";
import type { AskReceived, GroupInvited, InviteNews, Person } from "./api";
import { connect } from "./device";
import { heardNow, isTired, lookedAt, wasHeard, type HomeMemory } from "./home-memory";
import { newsOf, sayNews } from "./home-news";

const kept = new Map<string, string>();
const memory = () => JSON.parse(kept.get("home")!) as HomeMemory;
beforeEach(() => {
  kept.clear();
  connect({ site: "", kept: { read: (key) => kept.get(key) ?? null, write: (key, value) => void kept.set(key, value) }, token: { read: () => null, write: () => undefined, erase: () => undefined } });
});

const person = (user_id: number, username: string) => ({ user_id, username }) as Person;
const chloe = person(2, "Chloe");
const marius = person(3, "Marius");
const answer = { token: "a", title: "Thriller", picture_med: null, people: [chloe] } as unknown as InviteNews;
const ask = { token: "b", title: "RAM", picture_med: null, sender: marius } as unknown as AskReceived;

const invite = { sender: chloe, group: { code: "g", name: "Flatmates" } } as unknown as GroupInvited;

test("answers first, then requests, then groups, then what friends ask", () => {
  const all = newsOf([answer], [marius], [invite], [ask]);
  expect(all.map(({ kind }) => kind)).toEqual(["answer", "request", "invite", "ask"]);
  expect(all.map((news) => sayNews(news).title)).toEqual(["Chloe answered you", "Marius", "Chloe", "Marius asks you to rank"]);
  expect(newsOf([], [], [], [])).toEqual([]);
});

test("seen on two visits without a touch, a kind waits for something newer", () => {
  lookedAt(1, "answer", ["a 2"]);
  expect(isTired(memory().looks.answer, ["a 2"])).toBe(false);
  lookedAt(1, "answer", ["a 2"]);
  expect(isTired(memory().looks.answer, ["a 2"])).toBe(true);
  expect(isTired(memory().looks.answer, ["a 2", "a 3"])).toBe(false);
  lookedAt(1, "answer", ["a 2", "a 3"]);
  expect(memory().looks.answer!.times).toBe(1);
});

test("a touch is enough", () => {
  lookedAt(1, "request", ["3"], true);
  expect(isTired(memory().looks.request, ["3"])).toBe(true);
});

test("a song heard is so until the end of the day, and for the same person", () => {
  const noon = new Date(2026, 11, 27, 12);
  heardNow(1, 40, noon);
  expect(wasHeard(memory(), 40, noon)).toBe(true);
  expect(wasHeard(memory(), 40, new Date(2026, 11, 28, 1))).toBe(false);
  heardNow(2, 41, noon);
  expect(memory()).toMatchObject({ user: 2, heard: { tracks: [41] } });
});
