import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { type RecordName, session, type Skin, type User } from "@choosy/shared/api";
import { dressOf, nextAct, ONE_OF_EACH, SKINS, skinOf, someOf, trophyFacets, trophyScene, trophyUrl, wallSkins, type SkinName } from "@choosy/shared/trophies/skins";
import { MOTIONS } from "@choosy/shared/trophies/motions";
import { fakeApi, playlist, renderApp } from "@/test/render";

const lea: User = { user_id: 1, code: "leacode", username: "lea", email: "lea@example.com", avatar_design: null, record_skin: null, eyes_skin: null, is_guest: false, is_admin: false, is_suggested: true, visibility: "public", deezer_profile_id: null, instagram: null, tiktok: null, snapchat: null };
const skin = (name: string, over: Partial<Skin> = {}): Skin => ({ name, how: `How to get ${name}`, is_earned: true, is_new: false, ...over });

beforeEach(() => session.set("token"));

/** Nobody waits for me. */
const NOBODY = { "GET /friends": () => ({ friends: [], received: [], sent: [] }), "GET /groups/invites": () => [], "GET /invites": () => [], "GET /invites/asks": () => ({ received: [], sent: [] }) };

test.each(Object.keys(SKINS) as SkinName[])("%s draws three different records, the same each time", (name) => {
  const draw = () => (["gold", "platinum", "diamond"] as const).map((record) => trophyUrl(name, record, 7));
  expect(draw()).toEqual(draw());
  if (name === "classic") return expect(draw()).toEqual([undefined, undefined, undefined]);
  expect(new Set(draw()).size).toBe(3);
  for (const url of draw()) {
    const svg = new DOMParser().parseFromString(decodeURIComponent(url!.split(",").slice(1).join(",")), "image/svg+xml");
    expect(svg.querySelector("parsererror")).toBeNull();
    expect(svg.documentElement.outerHTML).not.toMatch(/NaN|undefined/);
  }
});

test("one of a kind: each ranking has its own coin", () => {
  for (const record of ["gold", "platinum", "diamond"] as const) expect(trophyUrl("coin", record, 1)).not.toBe(trophyUrl("coin", record, 2));
  expect(trophyUrl("doughnut", "gold", 1)).toBe(trophyUrl("doughnut", "gold", 2));
});

test("one of a kind: a coin given once stays the same from one version to the next", () => {
  const sum = (text: string) => [...text].reduce((total, letter) => (total * 31 + letter.charCodeAt(0)) % 1_000_003, 7);
  expect((["gold", "platinum", "diamond"] as const).map((record) => sum([1, 42, 1234].map((ranking) => trophyUrl("coin", record, ranking)).join("")))).toMatchInlineSnapshot(`
    [
      453110,
      507892,
      566120,
    ]
  `);
});

test("a skin this version does not know falls back on the classic one", () => {
  expect([skinOf("doughnut"), skinOf("from the future"), skinOf("toString"), skinOf(null)]).toEqual(["doughnut", "classic", "classic", "classic"]);
});

test("a new skin is announced at home, worn in the collection, and shown on the covers", async () => {
  let me = lea;
  let skins = [skin("classic", { how: null }), skin("doughnut", { is_new: true }), skin("gem", { is_earned: false }), skin("unknown")];
  const calls = fakeApi({
    ...NOBODY,
    "GET /users/me": () => me,
    "GET /playlists": () => [playlist({ placement_progress: 1, nb_rounds: 5, record_progress: 0 })],
    "GET /skins": () => skins,
    "POST /skins/seen": () => {
      skins = skins.map((s) => ({ ...s, is_new: false }));
      return null;
    },
    "PUT /users/me/skin": (body) => (me = { ...me, record_skin: (body as { skin: string }).skin }),
  });
  const { navigate } = renderApp("/");
  await userEvent.click(await screen.findByRole("link", { name: /^New skin\s*Doughnut$/ }));

  const doughnut = await screen.findByRole("radio", { name: /Doughnut/ });
  expect(within(doughnut).getByText("New")).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: /^Classic/ })).toBeChecked();
  expect(screen.getByText("How to get gem")).toBeInTheDocument();
  // With "One of each", which has nothing to earn, and without the one that this version does not know.
  expect(screen.getAllByRole("radio")).toHaveLength(3);
  // What each one was earned for stays there.
  expect(within(doughnut).getByText("How to get doughnut")).toBeInTheDocument();
  await waitFor(() => expect(calls.map((c) => c.key)).toContain("POST /skins/seen"));

  await userEvent.click(doughnut);
  expect(doughnut).toBeChecked();
  await waitFor(() => expect(calls.find((c) => c.key === "PUT /users/me/skin")?.body).toEqual({ skin: "doughnut" }));

  await navigate("/music");
  const badge = await screen.findByRole("img", { name: "gold record" });
  expect(badge.querySelector("img")).toHaveAttribute("src", trophyUrl("doughnut", "gold"));
  expect(screen.queryByRole("link", { name: /New skin/ })).not.toBeInTheDocument();
});

test("skins won together make one notice, and a dot leads to them until they are seen", async () => {
  let skins = [skin("classic", { how: null }), skin("doughnut", { is_new: true }), skin("heart"), skin("gem", { is_new: true })];
  fakeApi({
    ...NOBODY,
    "GET /users/me": () => lea,
    "GET /playlists": () => [playlist()],
    "GET /skins": () => skins,
    "POST /skins/seen": () => {
      skins = skins.map((s) => ({ ...s, is_new: false }));
      return null;
    },
  });
  const { navigate } = renderApp("/");
  expect(await screen.findByRole("link", { name: "2 new skins" })).toHaveAttribute("href", "/collection");
  const toCollection = () => screen.getByRole("link", { name: /^Collection/ });
  expect(within(toCollection()).getByRole("img", { name: "2 new skins" })).toBeInTheDocument();
  await userEvent.click(toCollection());
  // First among those found, before one won earlier.
  await waitFor(() => expect(screen.getAllByRole("radio").map((one) => one.textContent).slice(1, 4)).toEqual([expect.stringMatching(/^NewDoughnut/), expect.stringMatching(/^New/), expect.stringMatching(/^Classic/)]));
  await waitFor(() => expect(within(toCollection()).queryByRole("img")).not.toBeInTheDocument());
  await navigate("/");
  await screen.findAllByRole("link", { name: /Road trip/ });
  expect(screen.queryByRole("link", { name: "2 new skins" })).not.toBeInTheDocument();
});

test("a trophy moves in its own way when the pointer comes over its card", async () => {
  const animate = vi.fn<HTMLElement["animate"]>();
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  HTMLElement.prototype.animate = animate;
  fakeApi({ "GET /users/me": () => lea, "GET /playlists": () => [], "GET /skins": () => [skin("classic"), skin("heart")] });
  renderApp("/collection");
  const heart = await screen.findByRole("radio", { name: /^Extra life/ });
  animate.mockClear();
  await userEvent.hover(heart);
  expect(animate).toHaveBeenCalledTimes(3);
  expect(animate.mock.calls.map(([, options]) => options)).toEqual([0, 80, 160].map((delay) => ({ id: "trophy", duration: MOTIONS.beat.ms, delay })));
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
});

test("a skin with a scene plays it under the pointer, then comes back to rest", async () => {
  Element.prototype.animate = vi.fn<Element["animate"]>(() => ({}) as Animation);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  fakeApi({ "GET /users/me": () => lea, "GET /playlists": () => [], "GET /skins": () => [skin("classic"), skin("cat")] });
  renderApp("/collection");
  const card = await screen.findByRole("radio", { name: /^Purring record/ });
  const gold = card.querySelector("img")!;
  const still = trophyUrl("cat", "gold");
  vi.useFakeTimers();
  fireEvent(card.closest(".group")!, new Event("pointerenter"));
  act(() => void vi.advanceTimersByTime(300));
  expect(decodeURIComponent(gold.src)).toContain("@keyframes tail");
  act(() => void vi.advanceTimersByTime(MOTIONS.purr.ms + 400));
  expect(gold).toHaveAttribute("src", still);
  vi.useRealTimers();
  Reflect.deleteProperty(Element.prototype, "animate");
});

test("the owl spreads its wings or turns its head", () => {
  const motions = Array.from({ length: 400 }, (_, i) => nextAct("owl", { now: i * 5000 }).motion);
  expect(new Set(motions)).toEqual(new Set(["spread", "swivel"]));
  // Many in a row, each soon after the one before, do the same.
  const together = Array.from({ length: 40 }, (_, i) => nextAct("owl", { now: 400 * 5000 + i * 300 }).motion);
  expect(new Set(together).size).toBe(1);
});

test("the cat falls asleep when it is stroked too much, and wakes up", () => {
  const motions = Array.from({ length: 4 }, (_, i) => nextAct("cat", { now: 1e6 + i * 3000 }).motion);
  expect(motions).toEqual(["purr", "purr", "purr", "doze"]);
  expect(nextAct("cat", { now: 1e6 + 9000 + MOTIONS.doze.ms }).motion).toBe("purr");
});

test("the arcana: three cards side by side are never the same, nor the one at rest, and two are rare", () => {
  const random = vi.spyOn(Math, "random");
  const drawn = (chance: number, record: RecordName = "gold", ranking = 0) => {
    random.mockReturnValueOnce(chance);
    return nextAct("tarot", { record, ranking }).scene;
  };
  for (let i = 0; i < 60; i++) expect(new Set([drawn(0.3), drawn(i % 2 ? 0.3 : 0.8, "platinum"), drawn(0.8, "diamond")]).size).toBe(3);
  const [fool, lovers] = [drawn(0.01), drawn(0.05)];
  const common = Array.from({ length: 700 }, (_, i) => drawn(0.08 + (i % 90) / 100));
  expect(common).not.toContain(fool);
  expect(common).not.toContain(lovers);
  // All seven common ones, but the one at rest.
  expect(new Set(common).size).toBe(6);
  random.mockRestore();
});

test("the arcana: each ranking has its own card, and all of the pack are given", () => {
  const cards = Array.from({ length: 1000 }, (_, i) => trophyUrl("tarot", "gold", i + 1));
  const shares = [...new Set(cards)].map((card) => cards.filter((other) => other === card).length).sort((a, b) => a - b);
  expect(shares).toHaveLength(9);
  expect(shares[1]).toBeLessThan(80);
  expect(shares[2]).toBeGreaterThan(100);
  expect(shares[8]).toBeLessThan(170);
});

test("a click on the large records plays their motion again", async () => {
  const animate = vi.fn<Element["animate"]>(() => ({}) as Animation);
  Element.prototype.animate = animate;
  fakeApi({ "GET /users/me": () => lea, "GET /playlists": () => [], "GET /skins": () => [skin("classic")] });
  renderApp("/collection");
  const large = await screen.findByRole("button", { name: /^Play / });
  animate.mockClear();
  fireEvent.click(large);
  expect(animate.mock.calls.filter(([, options]) => (options as KeyframeAnimationOptions).id === "trophy")).toHaveLength(3);
  Reflect.deleteProperty(Element.prototype, "animate");
});

test("the snow of the globe has the colour of the cover, and no other skin takes it", () => {
  expect(trophyUrl("globe", "gold", 1, 200)).not.toBe(trophyUrl("globe", "gold", 1));
  expect(trophyUrl("cat", "gold", 1, 200)).toBe(trophyUrl("cat", "gold", 1));
});

test("every scene is a drawing the browser can read", () => {
  for (const name of Object.keys(SKINS) as SkinName[]) {
    // Most have a few acts that come back. Those that start apart make a new one each time, long to draw: a sample is enough.
    const draws = "apart" in SKINS[name] ? 40 : 300;
    const acts = new Set(Array.from({ length: draws }, (_, i) => nextAct(name, { now: 1e7 + i * 3000 })));
    for (const act of acts) {
      if (!act.scene) continue;
      const svg = new DOMParser().parseFromString(decodeURIComponent(trophyScene(name, "diamond", 3, act)!.split(",").slice(1).join(",")), "image/svg+xml");
      expect(svg.querySelector("parsererror")).toBeNull();
      expect(svg.documentElement.outerHTML).not.toMatch(/NaN|undefined/);
    }
  }
});

test("the wall mixes the skins found, and a new one does not shuffle it", () => {
  const rankings = Array.from({ length: 40 }, (_, i) => i * 7 + 3);
  const found: SkinName[] = ["classic", "doughnut", "gem", "neon", "cat", "heart", "coin", "owl"];
  const wall = wallSkins(rankings, "gem", found);
  expect(wall[0]).toBe("gem");
  expect(new Set(wall).size).toBe(found.length);
  // The one worn comes back more often than any other, never twice in a row, and the others are spread.
  const count = (walls: SkinName[], name: SkinName) => walls.filter((other) => other === name).length;
  for (const name of found.filter((other) => other !== "gem")) expect(count(wall, "gem")).toBeGreaterThan(count(wall, name));
  wall.forEach((name, i) => expect(wall[i - 1]).not.toBe(name));
  const two = wallSkins(rankings, "gem", ["classic", "gem"]);
  expect(count(two, "gem")).toBeGreaterThan(count(two, "classic"));
  expect(two).toContain("classic");
  const after = wallSkins(rankings, "gem", [...found, "disco"]);
  expect(after).toContain("disco");
  expect(after.filter((name, i) => name === wall[i]).length).toBeGreaterThan(8);
  expect(wallSkins([1, 2, 3], "classic", ["classic"])).toEqual(["classic", "classic", "classic"]);
  expect(wallSkins([1, 2], "doughnut", [])).toEqual(["doughnut", "doughnut"]);
});

test("the facets that flash are drawings too", () => {
  for (const name of ["gem", "disco"] as const) expect(new Set(trophyFacets(name)).size).toBe(4);
  expect(trophyFacets("classic")).toEqual([]);
});

test("the records hang on the wall, the rarest first, with the closest one to earn", async () => {
  fakeApi({
    "GET /users/me": () => ({ ...lea, record_skin: "doughnut" }),
    "GET /skins": () => [skin("classic"), skin("doughnut", { is_new: true })],
    "GET /playlists": () => [
      playlist({ playlist_id: 1, title: "Blonde", placement_progress: 1, nb_rounds: 5, record_progress: 0, nb_comparisons: 40 }),
      playlist({ playlist_id: 2, title: "SOS", placement_progress: 1, nb_rounds: 20, record_progress: 1, nb_comparisons: 1 }),
      playlist({ playlist_id: 3, title: "AM", placement_progress: 0.9 }),
      playlist({ playlist_id: 4, title: "IGOR", placement_progress: 0.1 }),
    ],
  });
  renderApp("/collection/records");
  const wall = within(await screen.findByRole("list", { name: "Your records" }));
  expect(wall.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/playlists/2", "/playlists/1", "/playlists/3/duel"]);
  const [first, , last] = wall.getAllByRole("listitem");
  expect(first).toHaveTextContent("SOSdiamond · 1 duel");
  expect(first!.querySelector(`img[src="${trophyUrl("doughnut", "diamond", 2)}"]`)).toBeInTheDocument();
  expect(last).toHaveTextContent("AM2 duels to gold");
  // The new skin is told on its tab, and stays new until it is opened.
  expect(await screen.findByRole("link", { name: /^Skins\s*New$/ })).toHaveAttribute("href", "/collection");
});

test("an empty wall says how to fill it", async () => {
  fakeApi({ "GET /users/me": () => lea, "GET /playlists": () => [], "GET /skins": () => [skin("classic")] });
  renderApp("/collection/records");
  expect(await screen.findByText("Your wall is waiting")).toBeInTheDocument();
});

test("a profile shows the skins of its owner, who alone can change them", async () => {
  const profile = {
    hidden: false, user: { ...lea, record_skin: "heart" }, relation: "none", socials: { instagram: null, tiktok: null, snapchat: null }, member_since: "2026-01-01T00:00:00Z", nb_friends: 0, nb_comparisons: 10, nb_albums: 0,
    nb_playlists: 0, records: { gold: 1, platinum: 2, diamond: 0 }, skins: ["heart", "gem", "unknown"], mutual_friends: [], albums: [], playlists: [], favourites: [],
    favourites_are_chosen: false, groups: [], compatibility: null,
  };
  const lists = [[playlist({ playlist_id: 4, title: "SOS", placement_progress: 1, nb_rounds: 12, record_progress: 0.2 })], [playlist({ playlist_id: 5, title: "Mix", placement_progress: 0.5 })]];
  fakeApi({ "GET /users/me": () => ({ ...lea, user_id: 2 }), "GET /playlists": () => [], "GET /profiles": () => profile,
    "GET /skins": () => [skin("classic", { how: null }), skin("heart", { is_earned: false })],
    // Albums, then playlists.
    "GET /profiles/playlists": () => lists.shift() ?? [],
  });
  renderApp("/u/lea-leacode");
  expect(await screen.findByRole("heading", { name: "Collection" })).toBeInTheDocument();
  expect(["Classic", "Extra life", "Cut stone"].map((title) => screen.getByText(title).closest("li")?.querySelector("img")?.getAttribute("src"))).toEqual([
    undefined,
    trophyUrl("heart", "platinum"),
    trophyUrl("gem", "platinum"),
  ]);

  // Its own tab: their records on the wall, then each skin with the feat behind it.
  await userEvent.click(within(screen.getByRole("navigation", { name: "Profile" })).getByRole("link", { name: "Collection" }));
  const wall = within(await screen.findByRole("list", { name: "Records of lea" }));
  expect(wall.getAllByRole("link").map((link) => link.textContent)).toEqual(["SOS"]);
  expect(await screen.findByText("How to get heart")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Change skin" })).not.toBeInTheDocument();
});

test("a skin that could not be worn is taken off", async () => {
  fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [],
    "GET /skins": () => [skin("classic"), skin("doughnut")],
    "PUT /users/me/skin": () => Response.json({ detail: "You haven't earned this skin yet" }, { status: 403 }),
  });
  renderApp("/collection");
  await userEvent.click(await screen.findByRole("radio", { name: /^Doughnut/ }));
  expect(await screen.findByText("Not saved. You haven't earned this skin yet")).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: /^Classic/ })).toBeChecked();
});

test("in test mode only, a button unlocks every skin, then goes back", async () => {
  let all = false;
  const handlers = {
    "GET /users/me": () => lea,
    "GET /playlists": () => [],
    "GET /skins": () => [skin("classic"), skin("gem", { is_earned: all })],
    "POST /skins/all": () => ((all = true), null),
    "DELETE /skins/all": () => ((all = false), null),
  };
  fakeApi({ ...handlers, "GET /auth/demo": () => ({ enabled: true, test_accounts: ["Alice"] }) });
  renderApp("/collection");
  await userEvent.click(await screen.findByRole("button", { name: "Test: unlock all" }));
  expect(await screen.findByRole("radio", { name: /^Cut stone/ })).toBeInTheDocument();
  await userEvent.click(await screen.findByRole("button", { name: "Test: only mine" }));
  expect(await screen.findByText("How to get gem")).toBeInTheDocument();
  cleanup();

  fakeApi({ ...handlers, "GET /auth/demo": () => ({ enabled: true, test_accounts: [] }) });
  renderApp("/collection");
  expect(await screen.findByRole("radio", { name: /^Classic/ })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Test/ })).not.toBeInTheDocument();
});

test("one record wears its own skin, chosen on the wall", async () => {
  let blonde = playlist({ playlist_id: 1, title: "Blonde", placement_progress: 1, nb_rounds: 5, record_progress: 0, nb_comparisons: 40 });
  const calls = fakeApi({
    "GET /users/me": () => ({ ...lea, record_skin: "doughnut" }),
    "GET /skins": () => [skin("classic"), skin("doughnut"), skin("gem"), skin("eyes-vinyl")],
    "GET /playlists": () => [blonde],
    "PATCH /playlists/1": (body) => (blonde = { ...blonde, ...(body as object) }),
  });
  renderApp("/collection/records");
  const wall = within(await screen.findByRole("list", { name: "Your records" }));
  const open = async () => {
    await userEvent.click(wall.getByRole("button", { name: "Skin of the record of Blonde" }));
    return within(await screen.findByRole("radiogroup", { name: "Skin of this record" }));
  };
  let choice = await open();
  expect(choice.getAllByRole("radio").map((radio) => radio.textContent)).toEqual(["Like the others", "Classic", "Doughnut", "Cut stone"]);
  expect(choice.getByRole("radio", { name: "Like the others" })).toBeChecked();
  await userEvent.click(choice.getByRole("radio", { name: "Cut stone" }));
  await waitFor(() => expect(calls.find((c) => c.key === "PATCH /playlists/1")?.body).toEqual({ record_skin: "gem" }));
  // At once, under the dialog: the record that was at rest does not come back.
  const frame = wall.getAllByRole("listitem", { hidden: true })[0]!;
  await waitFor(() => expect(frame.querySelector(`img[src="${trophyUrl("gem", "gold", 1)}"]`)).toBeInTheDocument());
  // Kept: it is still chosen when the dialog opens again.
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  choice = await open();
  expect(choice.getByRole("radio", { name: "Cut stone" })).toBeChecked();
});

test("a record wears its own skin first, then the one its owner wears, or its share of one of each", () => {
  const given = { record_skin: null, mixed_skin: "neon" };
  expect(dressOf(given, "gem")).toBe("gem");
  expect(dressOf(given, ONE_OF_EACH)).toBe("neon");
  expect(dressOf({ ...given, record_skin: "holo" }, ONE_OF_EACH)).toBe("holo");
  // Before its first duel, or with a skin that this version does not know.
  expect(dressOf({ record_skin: null, mixed_skin: null }, ONE_OF_EACH)).toBe("classic");
  expect(dressOf({ record_skin: null, mixed_skin: "from the future" }, ONE_OF_EACH)).toBe("classic");
  expect(someOf(["classic", "neon", "unknown", "gem"], 3)).toEqual(["gem", "neon", "classic"]);
});

test("one of each: worn in one touch, and each cover has its own", async () => {
  let me = lea;
  const calls = fakeApi({
    "GET /users/me": () => me,
    "GET /playlists": () => [
      playlist({ playlist_id: 1, title: "First", placement_progress: 1, nb_rounds: 5, record_progress: 0, mixed_skin: "doughnut" }),
      playlist({ playlist_id: 2, title: "Second", placement_progress: 1, nb_rounds: 5, record_progress: 0, mixed_skin: "neon" }),
    ],
    "GET /skins": () => [skin("classic", { how: null }), skin("doughnut"), skin("neon")],
    "PUT /users/me/skin": (body) => (me = { ...me, record_skin: (body as { skin: string }).skin }),
  });
  const { navigate } = renderApp("/collection");
  const mixed = await screen.findByRole("radio", { name: /^One of each/ });
  await userEvent.click(mixed);
  expect(mixed).toBeChecked();
  expect(screen.getByRole("radio", { name: /^Classic/ })).not.toBeChecked();
  await waitFor(() => expect(calls.find((c) => c.key === "PUT /users/me/skin")?.body).toEqual({ skin: "mixed" }));

  await navigate("/music");
  const badges = await screen.findAllByRole("img", { name: "gold record" });
  expect(new Set(badges.map((badge) => badge.querySelector("img")!.getAttribute("src")))).toEqual(new Set([trophyUrl("doughnut", "gold"), trophyUrl("neon", "gold")]));
});

test("with the classic skin alone, there is nothing to mix", async () => {
  fakeApi({ "GET /users/me": () => lea, "GET /playlists": () => [], "GET /skins": () => [skin("classic", { how: null }), skin("gem", { is_earned: false })] });
  renderApp("/collection");
  await screen.findByRole("radio", { name: /^Classic/ });
  expect(screen.queryByRole("radio", { name: /^One of each/ })).not.toBeInTheDocument();
});
