import { api, session, type AskReceived, type Invite, type InviteComparison } from "@choosy/shared/api";
import { screen, userEvent, waitFor } from "@testing-library/react-native";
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

test("a playlist of mine is ranked with a friend at one touch, and asked to rank an album", async () => {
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
  jest.spyOn(api, "playlist").mockResolvedValue({ ...music, kind: "album", deezer_id: 302127 } as never);
  const sent = (...ids: number[]) => ({ received: [], sent: ids.map((user_id) => ({ user_id, playlist_id: 7 })) });
  jest.spyOn(api, "asks").mockResolvedValue(sent());
  const ask = jest.spyOn(api, "askToRank").mockResolvedValue(sent(2));
  const takeBack = jest.spyOn(api, "takeBackAsk").mockResolvedValue(sent());
  const zoe = { ...ALICE, user_id: 3, username: "Zoe" };
  jest.spyOn(api, "friends").mockResolvedValue({ friends: [zoe, BOB], received: [], sent: [] } as never);
  jest.spyOn(api, "friendRankings").mockResolvedValue([{ ...zoe, playlist_id: 12 }] as never);
  await inApp(<ToInvite />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Send the link" })).toBeOnTheScreen());
  expect(screen.queryByRole("button", { name: "Rank it with Bob" })).toBeNull();
  await userEvent.press(await screen.findByRole("button", { name: "Ask Bob to rank Mine" }));
  expect(ask).toHaveBeenCalledWith(7, 2);
  await userEvent.press(await screen.findByRole("button", { name: "Take back what you asked Bob" }));
  expect(takeBack).toHaveBeenCalledWith(7, 2);
  // Zoe already ranks it: there is only to look.
  await userEvent.press(screen.getByRole("button", { name: "See how Zoe ranks it" }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/ranking/[id]", params: { id: 7, with: 3 } });
});

describe("what a friend asks me to rank", () => {
  const ask = { token: "abc", sender: ALICE, deezer_id: 302127, title: "Discovery", artist: "Daft Punk", picture_med: null, playlist_id: null, is_ready: false } as AskReceived;
  const start = () => jest.spyOn(api, "startInvite").mockResolvedValue({ playlist_id: 9 });
  beforeEach(() => session.set("a-token"));

  test("one touch starts the duels, whose first pause gives the result", async () => {
    const started = start();
    await inApp(<AskedCard asks={[ask]} me={BOB as never} />);
    await userEvent.press(screen.getByRole("button", { name: "Rank it, Discovery" }));
    expect(started).toHaveBeenCalledWith("abc");
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/duel/[id]", params: { id: 9 } }));
    expect(pendingInvite.of(9)).toBe("abc");
  });

  test("once enough duels are played, it leads to the result", async () => {
    const started = start();
    await inApp(<AskedCard asks={[{ ...ask, playlist_id: 9, is_ready: true }]} me={BOB as never} />);
    await userEvent.press(screen.getByRole("button", { name: "Compare, Discovery" }));
    expect(started).not.toHaveBeenCalled();
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/i/[token]", params: { token: "abc" } });
  });

  test("it can be put away", async () => {
    const away = jest.spyOn(api, "putAskAway").mockResolvedValue({ received: [], sent: [] });
    await inApp(<AskedCard asks={[ask]} me={BOB as never} />);
    await userEvent.press(screen.getByRole("button", { name: "Not now, Discovery" }));
    expect(away.mock.calls[0]![0]).toBe("abc");
  });
});
