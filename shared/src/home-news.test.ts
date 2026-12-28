import { beforeEach, expect, test } from "vitest";
import type { AskReceived, GroupInvited, InviteNews, Person, Skin } from "./api";
import { connect } from "./device";
import { heardNow, isTired, lookedAt, wasHeard, type HomeMemory } from "./home-memory";
import { newsOf, sayNews } from "./home-news";
import { newAmong } from "./wardrobe";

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

test("skins just won make one piece of news, after those who wait for me", () => {
  const skin = (name: string, is_new = true): Skin => ({ name, how: null, is_earned: true, is_new });
  const me = { eyes_skin: "eyes-vinyl" };
  // Neither one seen, nor eyes already worn, nor one that this version does not know.
  const names = newAmong([skin("classic", false), skin("doughnut"), skin("eyes-vinyl"), skin("unknown"), skin("eyes-lava")], me);
  expect(names).toEqual(["eyes-lava", "doughnut"]);
  const all = newsOf([], [marius], [], [], names);
  expect(all.map(({ kind }) => kind)).toEqual(["request", "skin"]);
  expect(sayNews(all[1]!)).toEqual({ title: "2 new skins" });
  expect(["doughnut", "eyes-lava"].map((name) => sayNews(newsOf([], [], [], [], [name])[0]!))).toEqual([{ title: "New skin", detail: "Doughnut" }, { title: "New eyes", detail: "Lava lamp" }]);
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
