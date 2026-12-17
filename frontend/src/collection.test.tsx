import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { session, type Skin, type User } from "@/lib/api";
import { SKINS, skinOf, trophyUrl, type SkinName } from "@/lib/trophies";
import { MOTIONS } from "@/lib/trophies/motions";
import { fakeApi, playlist, renderApp } from "@/test/render";

const lea: User = { user_id: 1, username: "lea", email: "lea@example.com", avatar_url: null, avatar_design: null, record_skin: null, is_guest: false, is_suggested: true, visibility: "public", deezer_profile_id: null, instagram: null, tiktok: null, snapchat: null };
const skin = (name: string, over: Partial<Skin> = {}): Skin => ({ name, how: `How to get ${name}`, is_earned: true, is_new: false, ...over });

beforeEach(() => session.set("token"));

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
  expect(trophyUrl("coin", "gold", 1)).not.toBe(trophyUrl("coin", "gold", 2));
  expect(trophyUrl("paper", "gold", 1)).toBe(trophyUrl("paper", "gold", 2));
});

test("a skin this version does not know falls back on the classic one", () => {
  expect([skinOf("paper"), skinOf("from the future"), skinOf("toString"), skinOf(null)]).toEqual(["paper", "classic", "classic", "classic"]);
});

test("a new skin is announced at home, worn in the collection, and shown on the covers", async () => {
  let me = lea;
  let skins = [skin("classic", { how: null }), skin("paper", { is_new: true }), skin("gem", { is_earned: false }), skin("unknown")];
  const calls = fakeApi({
    "GET /users/me": () => me,
    "GET /playlists": () => [playlist({ placement_progress: 1, nb_rounds: 5 })],
    "GET /skins": () => skins,
    "POST /skins/seen": () => {
      skins = skins.map((s) => ({ ...s, is_new: false }));
      return null;
    },
    "PUT /users/me/skin": (body) => (me = { ...me, record_skin: (body as { skin: string }).skin }),
  });
  const { navigate } = renderApp("/");
  await userEvent.click(await screen.findByRole("link", { name: "New skin: Cut paper" }));

  const paper = await screen.findByRole("radio", { name: /Cut paper/ });
  expect(within(paper).getByText("New")).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "Classic" })).toBeChecked();
  expect(screen.getByText("How to get gem")).toBeInTheDocument();
  expect(screen.getAllByRole("radio")).toHaveLength(2);
  await waitFor(() => expect(calls.map((c) => c.key)).toContain("POST /skins/seen"));

  await userEvent.click(paper);
  expect(paper).toBeChecked();
  await waitFor(() => expect(calls.find((c) => c.key === "PUT /users/me/skin")?.body).toEqual({ skin: "paper" }));

  await navigate("/music");
  const badge = await screen.findByRole("img", { name: "gold record" });
  expect(badge.querySelector("img")).toHaveAttribute("src", trophyUrl("paper", "gold"));
  expect(screen.queryByRole("link", { name: /New skin/ })).not.toBeInTheDocument();
});

test("a trophy moves in its own way when the pointer comes over its card", async () => {
  const animate = vi.fn<HTMLElement["animate"]>();
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  HTMLElement.prototype.animate = animate;
  fakeApi({ "GET /users/me": () => lea, "GET /playlists": () => [], "GET /skins": () => [skin("classic"), skin("heart")] });
  renderApp("/collection");
  const heart = await screen.findByRole("radio", { name: "Extra life" });
  animate.mockClear();
  await userEvent.hover(heart);
  expect(animate).toHaveBeenCalledTimes(3);
  expect(animate.mock.calls.map(([, options]) => options)).toEqual([0, 80, 160].map((delay) => ({ id: "trophy", duration: MOTIONS.beat.ms, delay })));
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
});

test("a profile shows the skins of its owner, who alone can change them", async () => {
  const profile = {
    hidden: false, user: { ...lea, record_skin: "heart" }, relation: "none", socials: { instagram: null, tiktok: null, snapchat: null }, member_since: "2026-01-01T00:00:00Z", nb_friends: 0, nb_comparisons: 10, nb_albums: 0,
    nb_playlists: 0, records: { gold: 1, platinum: 2, diamond: 0 }, skins: ["heart", "gem", "unknown"], mutual_friends: [], albums: [], playlists: [], favourites: [],
    favourites_are_chosen: false, compatibility: null,
  };
  fakeApi({ "GET /users/me": () => ({ ...lea, user_id: 2 }), "GET /playlists": () => [], "GET /profiles": () => profile });
  renderApp("/u/lea");
  expect(await screen.findByRole("heading", { name: "Collection" })).toBeInTheDocument();
  expect(["Classic", "Extra life", "Cut stone"].map((title) => screen.getByTitle(title).querySelector("img")?.getAttribute("src"))).toEqual([
    undefined,
    trophyUrl("heart", "platinum"),
    trophyUrl("gem", "platinum"),
  ]);
  expect(screen.queryByRole("link", { name: "Change skin" })).not.toBeInTheDocument();
});

test("a skin that could not be worn is taken off", async () => {
  fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [],
    "GET /skins": () => [skin("classic"), skin("paper")],
    "PUT /users/me/skin": () => Response.json({ detail: "You haven't earned this skin yet" }, { status: 403 }),
  });
  renderApp("/collection");
  await userEvent.click(await screen.findByRole("radio", { name: "Cut paper" }));
  expect(await screen.findByText("You haven't earned this skin yet")).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "Classic" })).toBeChecked();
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
  expect(await screen.findByRole("radio", { name: "Cut stone" })).toBeInTheDocument();
  await userEvent.click(await screen.findByRole("button", { name: "Test: only mine" }));
  expect(await screen.findByText("How to get gem")).toBeInTheDocument();
  cleanup();

  fakeApi({ ...handlers, "GET /auth/demo": () => ({ enabled: true, test_accounts: [] }) });
  renderApp("/collection");
  expect(await screen.findByRole("radio", { name: "Classic" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Test/ })).not.toBeInTheDocument();
});
