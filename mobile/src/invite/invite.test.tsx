import { api, session, type AskReceived, type Invite, type InviteComparison } from "@choosy/shared/api";
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { Share } from "react-native";
import { inApp } from "@/test/in-app";
import Invitation from "@/app/i/[token]";
import ToInvite from "@/app/ranking/[id]/invite";
import { AskedCard } from "@/invite/asked";
import Reveal from "@/app/reveal/[token]";
import { queries } from "@/device/queries";
import { SITE } from "@/device/site";
import { inviteIn } from "@/invite/link";
import { pendingInvite } from "@/invite/pending";

jest.mock("@/device/player", () => ({ player: { toggle: jest.fn(), stop: jest.fn() }, usePreviewStatus: () => "idle", useSound: jest.fn() }));
jest.mock("@/device/feel", () => ({ feel: { touch: jest.fn(), win: jest.fn() } }));
jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn(), canGoBack: () => false };
jest.mock("expo-router", () => ({ Redirect: () => null, useRouter: () => mockRouter, useLocalSearchParams: () => ({ token: "abc", id: "7" }) }));

const ALICE = { user_id: 1, username: "Alice", avatar_design: null, record_skin: null, code: "a" };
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

describe("who else should rank it", () => {
  const ZOE = { ...ALICE, user_id: 3, username: "Zoe" };
  const sent = (...ids: number[]) => ({ received: [], sent: ids.map((user_id) => ({ user_id, playlist_id: 7 })) });
  beforeEach(() => {
    session.set("a-token");
    jest.spyOn(api, "me").mockResolvedValue({ ...ALICE, is_guest: false } as never);
    jest.spyOn(api, "friends").mockResolvedValue({ friends: [BOB, ZOE], received: [], sent: [] } as never);
    jest.spyOn(api, "friendTastes").mockResolvedValue([]);
    jest.spyOn(api, "inviteNews").mockResolvedValue([]);
    jest.spyOn(api, "groups").mockResolvedValue([]);
    jest.spyOn(api, "createInvite").mockResolvedValue({ token: "abc", answers: [] });
    jest.spyOn(api, "playlist").mockResolvedValue({ playlist_id: 7, title: "Mine", kind: "album", role: "owner", deezer_id: 302127 } as never);
    jest.spyOn(api, "playlistTracks").mockResolvedValue([]);
    jest.spyOn(api, "asks").mockResolvedValue(sent());
    // Zoe already ranks it.
    jest.spyOn(api, "friendRankings").mockResolvedValue([{ ...ZOE, playlist_id: 12 }] as never);
  });

  test("a friend is chosen, then asked, and taken back", async () => {
    const ask = jest.spyOn(api, "askToRank").mockResolvedValue(sent(2));
    const takeBack = jest.spyOn(api, "takeBackAsk").mockResolvedValue(sent());
    await inApp(<ToInvite />);
    await userEvent.press(await screen.findByRole("checkbox", { name: "Bob" }));
    await userEvent.press(screen.getByRole("button", { name: "Ask Bob" }));
    expect(ask).toHaveBeenCalledWith(7, 2);
    await userEvent.press(await screen.findByRole("checkbox", { name: "Bob, Asked" }));
    await userEvent.press(screen.getByRole("button", { name: "Take back what you asked" }));
    expect(takeBack).toHaveBeenCalledWith(7, 2);
  });

  test("someone who ranked it is seen, and can still be in a group", async () => {
    await inApp(<ToInvite />);
    await userEvent.press(await screen.findByRole("checkbox", { name: "Zoe, Ranked it" }));
    await userEvent.press(screen.getByRole("button", { name: "See their ranking" }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/ranking/[id]", params: { id: 7, with: 3 } });
    await userEvent.press(screen.getByRole("checkbox", { name: "Bob" }));
    expect(screen.getByRole("button", { name: "Ask (1)" })).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "As a group" }));
    const create = jest.spyOn(api, "createGroup").mockResolvedValue({ code: "g" } as never);
    await userEvent.type(screen.getByLabelText("Name of the group"), "Flatmates");
    await userEvent.press(screen.getByRole("button", { name: "Create and invite Zoe and Bob" }));
    expect(create).toHaveBeenCalledWith({ name: "Flatmates", is_open: true, playlist_id: 7, invite: [3, 2] });
  });

  test("a link shows what it is before it is sent", async () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
    await inApp(<ToInvite />);
    await userEvent.press(await screen.findByRole("button", { name: "Link" }));
    expect(screen.getByText("No account needed to answer")).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Send" }));
    // Alone: words beside it would make AirDrop send a file of text.
    expect(share).toHaveBeenCalledWith({ url: expect.stringContaining("/i/abc") }, { subject: "I ranked Mine. Would you agree?" });
  });

  test("it is proposed to one of my groups", async () => {
    jest.spyOn(api, "groups").mockResolvedValue([{ code: "g", name: "Flatmates", is_open: true, people: [ALICE], nb_people: 3, covers: [], to_rank: [] }]);
    jest.spyOn(api, "groupsProposed").mockResolvedValue([]);
    const propose = jest.spyOn(api, "proposeToGroup").mockResolvedValue({ code: "g" } as never);
    await inApp(<ToInvite />);
    await screen.findByRole("checkbox", { name: "Bob" });
    await userEvent.press(screen.getByRole("button", { name: "Group" }));
    await userEvent.press(await screen.findByRole("button", { name: /^Flatmates/ }));
    expect(propose).toHaveBeenCalledWith("g", { playlist_id: 7 });
  });
});

describe("what a friend asks me to rank", () => {
  const ask = { token: "abc", sender: ALICE, kind: "album", deezer_id: 302127, title: "Discovery", artist: "Daft Punk", picture_med: null, playlist_id: null, is_ready: false } as AskReceived;
  const start = () => jest.spyOn(api, "startInvite").mockResolvedValue({ playlist_id: 9 });
  beforeEach(() => session.set("a-token"));

  test("one touch starts the duels, whose first pause gives the result", async () => {
    const started = start();
    await inApp(<AskedCard ask={ask} />);
    await userEvent.press(screen.getByRole("button", { name: "Rank it, Discovery" }));
    expect(started).toHaveBeenCalledWith("abc");
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/duel/[id]", params: { id: 9 } }));
    expect(pendingInvite.of(9)).toBe("abc");
  });

  test("once enough duels are played, it leads to the result", async () => {
    const started = start();
    await inApp(<AskedCard ask={{ ...ask, playlist_id: 9, is_ready: true }} />);
    await userEvent.press(screen.getByRole("button", { name: "Compare, Discovery" }));
    expect(started).not.toHaveBeenCalled();
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/i/[token]", params: { token: "abc" } });
  });

  test("it can be put away", async () => {
    const away = jest.spyOn(api, "putAskAway").mockResolvedValue({ received: [], sent: [] });
    await inApp(<AskedCard ask={ask} />);
    await userEvent.press(screen.getByRole("button", { name: "Not now, Discovery" }));
    expect(away.mock.calls[0]![0]).toBe("abc");
  });
});
