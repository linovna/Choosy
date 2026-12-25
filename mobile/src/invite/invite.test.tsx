import { api, session, type Invite, type InviteComparison } from "@choosy/shared/api";
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { inApp } from "@/test/in-app";
import Invitation from "@/app/i/[token]";
import ToInvite from "@/app/ranking/[id]/invite";
import Reveal from "@/app/reveal/[token]";
import { queries } from "@/device/queries";
import { SITE } from "@/device/site";
import { inviteIn } from "@/invite/link";
import { pendingInvite } from "@/invite/pending";

jest.mock("@/device/player", () => ({ player: { toggle: jest.fn(), stop: jest.fn() }, usePreviewStatus: () => "idle", releaseSound: jest.fn() }));
jest.mock("@/device/feel", () => ({ feel: { touch: jest.fn(), win: jest.fn() } }));
jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn(), canGoBack: () => false };
jest.mock("expo-router", () => ({ Redirect: () => null, useRouter: () => mockRouter, useLocalSearchParams: () => ({ token: "abc", id: "7" }) }));

const ALICE = { user_id: 1, username: "Alice", avatar_url: null, avatar_design: null, record_skin: null, code: "a" };
const BOB = { ...ALICE, user_id: 2, username: "Bob" };
const INVITE = { sender: ALICE, title: "An album", artist: "Someone", kind: "album", picture_med: null, picture_big: null, befriends: true } as unknown as Invite;
const track = { track_id: 1, title: "Song 1", artist: "Someone", preview_url: null, cover_url: null };
const comparison = (more: object) => ({ person: ALICE, playlist_id: 9, is_sender: false, relation: "none", waiting_for: null, needs_name: false, has_joined: true, is_brief: false, nb_people: 2, compatibility: null, ...more }) as unknown as InviteComparison;

beforeEach(() => {
  jest.restoreAllMocks();
  Object.values(mockRouter).forEach((f) => "mockClear" in f && f.mockClear());
  session.clear();
  jest.spyOn(api, "invite").mockResolvedValue(INVITE);
  jest.spyOn(api, "playlists").mockResolvedValue([]);
});
// Else what it keeps for a week holds Jest.
afterEach(() => queries.clear());

test("a link of Choosy is known wherever it is pasted from", () => {
  expect(inviteIn(`Do we hear the same thing? ${SITE}/i/abcDEF123456`)).toBe("abcDEF123456");
  expect(inviteIn("https://www.deezer.com/album/302127")).toBeUndefined();
});

test("without an account, a link leads to the first duel in one touch", async () => {
  jest.spyOn(api, "startInviteAsGuest").mockResolvedValue({ access_token: "guest", playlist_id: 9 } as never);
  await inApp(<Invitation />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Start" })).toBeOnTheScreen());
  await userEvent.press(screen.getByRole("button", { name: "Start" }));
  await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/duel/[id]", params: { id: 9 } }));
  expect(session.get()).toBe("guest");
  // The first pause of these duels leads back to the result.
  expect(pendingInvite.of(9)).toBe("abc");
});

test("the figure comes with the songs that say why, and becoming friends is offered", async () => {
  session.set("a-token");
  jest.spyOn(api, "me").mockResolvedValue({ ...BOB, is_guest: false } as never);
  jest.spyOn(api, "inviteNews").mockResolvedValue([]);
  const both = { track, my_place: 1, their_place: 2, my_love: 0.9, their_love: 0.9, nb_compared: 13 };
  jest.spyOn(api, "inviteComparison").mockResolvedValue(comparison({ compatibility: { score: 0.829, both_love: [both], disagreements: [] } }));
  await inApp(<Reveal />);
  await waitFor(() => expect(screen.getByText("82%")).toBeOnTheScreen(), { timeout: 4500 });
  await waitFor(() => expect(screen.getByRole("button", { name: "Song 1, 1st for you, 2nd for Alice" })).toBeOnTheScreen());
  const accept = jest.spyOn(api, "acceptInviteFriend").mockResolvedValue({} as never);
  await userEvent.press(screen.getByRole("button", { name: /friends/i }));
  expect(accept).toHaveBeenCalledWith("abc");
});

test("a playlist of mine is ranked with a friend at one touch, an album only by a link", async () => {
  session.set("a-token");
  jest.spyOn(api, "me").mockResolvedValue({ ...ALICE, is_guest: false } as never);
  jest.spyOn(api, "friends").mockResolvedValue({ friends: [BOB], received: [], sent: [] } as never);
  jest.spyOn(api, "createInvite").mockResolvedValue({ token: "abc", answers: [] });
  const add = jest.spyOn(api, "addMember").mockResolvedValue([] as never);
  const music = { playlist_id: 7, title: "Mine", kind: "playlist", role: "owner", nb_members: 0 };
  jest.spyOn(api, "playlist").mockResolvedValue(music as never);
  const { unmount } = await inApp(<ToInvite />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Rank it with Bob" })).toBeOnTheScreen());
  await userEvent.press(screen.getByRole("button", { name: "Rank it with Bob" }));
  await waitFor(() => expect(add).toHaveBeenCalledWith(7, 2));
  await unmount();
  jest.spyOn(api, "playlist").mockResolvedValue({ ...music, kind: "album" } as never);
  await inApp(<ToInvite />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Send the link" })).toBeOnTheScreen());
  expect(screen.queryByRole("button", { name: "Rank it with Bob" })).toBeNull();
});
