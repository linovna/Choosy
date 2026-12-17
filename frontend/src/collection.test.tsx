import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { session, type Skin, type User } from "@/lib/api";
import { SKINS, skinOf, trophyUrl, type SkinName } from "@/lib/trophies";
import { fakeApi, playlist, renderApp } from "@/test/render";

const lea: User = { user_id: 1, username: "lea", email: "lea@example.com", avatar_url: null, avatar_design: null, record_skin: null, is_guest: false, is_suggested: true, visibility: "public", deezer_profile_id: null };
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

  await navigate("/");
  const badge = await screen.findByRole("img", { name: "gold record" });
  expect(badge.querySelector("img")).toHaveAttribute("src", trophyUrl("paper", "gold"));
  expect(screen.queryByRole("link", { name: /New skin/ })).not.toBeInTheDocument();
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
