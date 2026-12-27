import { expect, test } from "vitest";
import type { FriendTaste } from "./api";
import { friendLines, inOrder, type Friend } from "./friends";

const NOW = new Date("2026-12-25T12:00:00Z").getTime();
let id = 0;
const friend = (username: string, taste: Partial<FriendTaste> = {}): Friend => {
  id += 1;
  return {
    user_id: id, code: username, username, avatar_url: null, avatar_design: null, record_skin: null,
    taste: {
      user_id: id, compatibility: 0.7, friends_since: "2026-03-01T00:00:00Z", nb_in_common: 2,
      records: { gold: 0, platinum: 0, diamond: 0 }, best_record: null, both_love: null, divides: null, ...taste,
    },
  };
};
const diamond = { records: { gold: 3, platinum: 0, diamond: 1 }, best_record: "Brol" };

test("two lines in a row are not of the same kind when there is something else to say", () => {
  const all = [friend("Ana", { both_love: "Creep" }), friend("Ben", { both_love: "Karma Police", ...diamond }), friend("Cleo", { both_love: "Airbag" }), friend("Dan", { both_love: "Lucky" })];
  expect(friendLines(all, NOW)).toEqual(["You both love Creep", "A diamond on Brol", "You both love Airbag", "You both love Lucky"]);
});

test("those who hardly agree are told what divides them first", () => {
  expect(friendLines([friend("Ana", { compatibility: 0.4, both_love: "Creep", divides: "Brol" })], NOW)).toEqual(["You disagree on Brol"]);
});

test("without anything to tell, what we could do", () => {
  expect(friendLines([friend("Ana", { nb_in_common: 0, compatibility: null }), friend("Ben", { nb_in_common: 1 })], NOW)).toEqual(["Rank something in common", "1 ranking in common"]);
});

test("a new friend whom nothing compares comes first, for a week", () => {
  const lately = friend("Zoe", { compatibility: null, nb_in_common: 0, friends_since: "2026-12-22T00:00:00Z" });
  const before = friend("Yan", { compatibility: null, nb_in_common: 0, friends_since: "2026-12-10T00:00:00Z" });
  const names = (order: Parameters<typeof inOrder>[1]) => inOrder([before, friend("Ana"), lately, friend("Ben", { compatibility: 0.9 })], order, NOW).map(({ friend }) => friend.username);
  expect(names("closest")).toEqual(["Zoe", "Ben", "Ana", "Yan"]);
  expect(names("different")).toEqual(["Ana", "Ben", "Yan", "Zoe"]);
  expect(names("name")).toEqual(["Ana", "Ben", "Yan", "Zoe"]);
  expect(names("newest")[0]).toBe("Zoe");
});

test("the line says what the order looks at", () => {
  const all = [friend("Ana"), friend("Ben", diamond)];
  expect(inOrder(all, "records", NOW).map(({ line }) => line)).toEqual(["1 diamond, 3 gold", "No record yet"]);
  expect(inOrder(all, "common", NOW)[0]!.line).toBe("2 rankings in common");
  expect(inOrder(all, "newest", NOW)[0]!.line).toBe("Friends since March 2026");
});
