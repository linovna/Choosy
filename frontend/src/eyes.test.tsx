import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Logo } from "@/components/brand";
import { BigMascot } from "@/components/mascot";
import { PeepingEyes } from "@/components/peeping-eyes";
import { session, type Skin, type User } from "@choosy/shared/api";
import { EYE_SKINS } from "@choosy/shared/eyes/index";
import { EYES, eyesOf } from "@choosy/shared/eyes/names";
import { MOODS, type Look } from "@choosy/shared/mascot";
import { WornEyes } from "@/lib/worn-skin";
import { fakeApi, playlist, renderApp } from "@/test/render";

const lea: User = { user_id: 1, code: "leacode", username: "lea", email: "lea@example.com", avatar_design: null, record_skin: null, eyes_skin: null, is_guest: false, is_admin: false, is_suggested: true, visibility: "public", deezer_profile_id: null, instagram: null, tiktok: null, snapchat: null };
const skin = (name: string, over: Partial<Skin> = {}): Skin => ({ name, how: `How to get ${name}`, is_earned: true, is_new: false, ...over });

test.each(Object.entries(EYE_SKINS))("%s draws every mood with real numbers", (_, { body, animate }) => {
  for (const eye of [0, 1] as const) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.innerHTML = body("test", eye);
    const paint = animate((key) => {
      const node = svg.querySelector(`[data-k="${key}"]`);
      if (!node) throw new Error(`nothing is called ${key}`);
      return node;
    }, eye);
    const look: Look = { x: 8, y: -3, r: 13, glint: 1, seen: 1, t: 0, dt: 0, mood: null, since: Infinity, pushX: 0, pushY: 0 };
    paint(look);
    for (const mood of MOODS)
      for (let i = 1; i < 16; i++) paint({ ...look, x: 20 * Math.sin(i), t: i / 8, dt: 0.05, mood, since: i / 8, pushX: i % 7 === 0 ? 200 : 0, pushY: i % 5 === 0 ? -200 : 0 });
    expect(svg.innerHTML).not.toMatch(/NaN|Infinity|undefined/);
  }
});

test("the large eyes wear the skin chosen, once its drawing is there", async () => {
  const { container } = render(
    <WornEyes value="eyes-vinyl">
      <BigMascot />
    </WornEyes>,
  );
  await waitFor(() => expect(container.querySelectorAll('[data-k="spin"]')).toHaveLength(2));
  expect(container.querySelector("svg")).not.toHaveClass("invisible");
  expect([eyesOf("eyes-lava"), eyesOf("from the future"), eyesOf("toString"), eyesOf(null)]).toEqual(["eyes-lava", "eyes", "eyes", "eyes"]);
  expect(Object.keys(EYES)).toEqual(["eyes", ...Object.keys(EYE_SKINS)]);
});

test("so do the tiny eyes that peep", async () => {
  const { container } = render(
    <WornEyes value="eyes-lava">
      <PeepingEyes isUp />
    </WornEyes>,
  );
  await waitFor(() => expect(container.querySelectorAll('[data-k="wax"]')).toHaveLength(2));
});

test("the name wears it too, and never goes without its eyes", async () => {
  const { container } = render(
    <WornEyes value="eyes-prism">
      <Logo />
    </WornEyes>,
  );
  expect(container.querySelector(".fill-primary, [data-k]")).toBeInTheDocument();
  await waitFor(() => expect(container.querySelectorAll('[data-k="halo"]')).toHaveLength(2));
  expect(container.querySelector(".fill-primary")).not.toBeInTheDocument();
});

test("a skin of the eyes is announced, then worn from its own tab", async () => {
  let me = lea;
  let skins = [skin("classic", { how: null }), skin("doughnut", { is_new: true }), skin("eyes", { how: null }), skin("eyes-lava", { is_new: true }), skin("eyes-prism", { is_earned: false })];
  session.set("token");
  const calls = fakeApi({
    "GET /users/me": () => me,
    "GET /playlists": () => [],
    "GET /skins": () => skins,
    "POST /skins/seen": () => {
      skins = skins.map((s) => (s.name.startsWith("eyes") ? { ...s, is_new: false } : s));
      return null;
    },
    "PUT /users/me/skin": (body) => (me = { ...me, eyes_skin: (body as { skin: string }).skin }),
  });
  renderApp("/collection/eyes");
  const lava = await screen.findByRole("radio", { name: /Lava lamp/ });
  expect(await within(lava).findByText("New")).toBeInTheDocument();
  expect(screen.getAllByRole("radio")).toHaveLength(2);
  expect(screen.getByRole("radio", { name: /^Classic/ })).toBeChecked();
  expect(screen.getByText("How to get eyes-prism")).toBeInTheDocument();
  // Those of the records are on the other tab, still new.
  expect(await screen.findByRole("link", { name: /^Skins\s*New$/ })).toBeInTheDocument();
  await act(() => userEvent.click(lava));
  expect(lava).toBeChecked();
  await waitFor(() => expect(calls.find((c) => c.key === "PUT /users/me/skin")?.body).toEqual({ skin: "eyes-lava" }));
  vi.unstubAllGlobals();
});

test("eyes just earned take the whole window once, and are worn from there", async () => {
  localStorage.clear();
  let me = lea;
  session.set("token");
  const calls = fakeApi({
    "GET /users/me": () => me,
    "GET /playlists": () => [playlist({ playlist_id: 1, title: "Road trip" })],
    "GET /skins": () => [skin("eyes", { how: null }), skin("eyes-lava", { is_new: true, how: "Earn gold on 10 albums of the 1970s" })],
    "PUT /users/me/skin": (body) => (me = { ...me, eyes_skin: (body as { skin: string }).skin }),
  });
  renderApp("/");
  expect(await screen.findByRole("heading", { name: "Lava lamp" }, { timeout: 4000 })).toBeInTheDocument();
  expect(screen.getByText("Earn gold on 10 albums of the 1970s")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Wear them" }));
  await waitFor(() => expect(calls.find((c) => c.key === "PUT /users/me/skin")?.body).toEqual({ skin: "eyes-lava" }));
  await waitFor(() => expect(screen.queryByRole("heading", { name: "Lava lamp" })).not.toBeInTheDocument());
  cleanup();
  renderApp("/");
  await screen.findAllByRole("link", { name: /Road trip/ });
  expect(screen.queryByRole("heading", { name: "Lava lamp" })).not.toBeInTheDocument();
  // Worn, they were seen.
  expect(screen.queryByRole("link", { name: /^New eyes\s*Lava lamp$/ })).not.toBeInTheDocument();
  vi.unstubAllGlobals();
});

test("eyes left for later are not said twice at once: a line tells them on the next visit", async () => {
  localStorage.clear();
  session.set("token");
  fakeApi({
    "GET /users/me": () => ({ ...lea, user_id: 2 }),
    "GET /playlists": () => [playlist({ playlist_id: 1, title: "Road trip" })],
    "GET /friends": () => ({ friends: [], received: [], sent: [] }),
    "GET /groups/invites": () => [],
    "GET /invites": () => [],
    "GET /invites/asks": () => ({ received: [], sent: [] }),
    "GET /skins": () => [skin("eyes", { how: null }), skin("eyes-lava", { is_new: true })],
  });
  renderApp("/");
  await userEvent.click(await screen.findByRole("button", { name: "Not now" }, { timeout: 4000 }));
  await screen.findAllByRole("link", { name: /Road trip/ });
  expect(screen.queryByRole("link", { name: /^New eyes\s*Lava lamp$/ })).not.toBeInTheDocument();
  // A dot says where they are, in the side bar and on the account of a small screen.
  expect(screen.getAllByRole("img", { name: "New eyes: Lava lamp" })).toHaveLength(2);
  cleanup();
  renderApp("/");
  expect(await screen.findByRole("link", { name: /^New eyes\s*Lava lamp$/ })).toHaveAttribute("href", "/collection/eyes");
  vi.unstubAllGlobals();
});
