import "@/device/connect";
import { api, session, type Final as FinalOf, type Playlist, type Profile } from "@choosy/shared/api";
import { FRENCH } from "@choosy/shared/fr/french";
import { speak } from "@choosy/shared/i18n";
import { NUMBERS } from "@choosy/shared/sign-up";
import type { Story } from "@choosy/shared/story";
import { mondayOf } from "@choosy/shared/weekly-album";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { Alert, Share } from "react-native";
import Final from "@/app/final";
import StoryScreen from "@/app/story";
import { queries } from "@/device/queries";
import { Me } from "@/pages/me";
import { drawStory } from "@/story/draw";
import { inApp } from "@/test/in-app";

jest.mock("@/design/menu", () => ({ Menu: require("@/test/no-native").OpenMenu }));
jest.mock("@/records/record", () => ({ Record: () => null }));
jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
jest.mock("@/duel/covers", () => ({ coverImage: async () => null, useCoverImage: () => null }));
jest.mock("@/duel/screen", () => ({ DuelScreen: () => null }));
jest.mock("@/story/draw", () => ({ drawStory: jest.fn() }));
jest.mock("@/device/player", () => ({ player: { toggle: jest.fn() }, usePlayingTrackId: () => null, usePreviewStatus: () => "idle", useSound: jest.fn() }));
jest.mock("@/device/feel", () => ({ feel: { touch: jest.fn(), win: jest.fn() } }));
const mockCopied = jest.fn().mockResolvedValue(true);
jest.mock("expo-clipboard", () => ({ setStringAsync: (text: string) => mockCopied(text) }));
const mockRouter = { canGoBack: () => true, back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, Redirect: () => null }));

const ALICE = { user_id: 1, username: "Alice", code: "alice", avatar_design: null, record_skin: null, eyes_skin: null, is_guest: false, visibility: "public" };
const song = (track_id: number, title: string) => ({ track_id, title, artist: "Someone", preview_url: null, cover_url: null });
const finalist = (track_id: number, title: string) => ({ track: song(track_id, title), playlist_title: "OK Computer", is_new: false, rating: 800, matches_played: 0 });
const FINAL = { rankings_needed: 0, progress: 0, is_over: false, is_decided: false, nb_new: 0, finalists: [finalist(1, "Airbag"), finalist(2, "Lucky")] } as unknown as FinalOf;
const DIAMOND = { playlist_id: 7, title: "OK Computer", kind: "album", role: "owner", nb_tracks: 12, nb_rounds: 20, record_progress: 1, nb_comparisons: 120, placement_progress: 1, picture_med: null, picture_big: null, record_skin: null } as unknown as Playlist;

let profile: Pick<Profile & { hidden: false }, "favourites" | "nb_comparisons">;
beforeEach(() => {
  session.set("a-token");
  jest.clearAllMocks();
  profile = { favourites: [song(1, "Airbag")] as never, nb_comparisons: 120 };
  jest.spyOn(api, "me").mockResolvedValue(ALICE as never);
  jest.spyOn(api, "playlists").mockResolvedValue([DIAMOND]);
  jest.spyOn(api, "profile").mockImplementation(async () => ({ user: ALICE, hidden: false, relation: "self", member_since: "2026-01-01T00:00:00Z", ...profile }) as never);
  jest.spyOn(api, "skins").mockResolvedValue([]);
  jest.spyOn(api, "nextFinalDuel").mockImplementation(() => new Promise(() => undefined));
  jest.spyOn(api, "final").mockResolvedValue(FINAL);
});
afterEach(() => {
  queries.clear();
  speak("en");
});

test("my page has my favourites, my records and the way to share both", async () => {
  await inApp(<Me />);
  await waitFor(() => expect(screen.getByRole("button", { name: "My number one: Airbag, Someone" })).toBeOnTheScreen());
  expect(screen.getByText("My records")).toBeOnTheScreen();
  expect(screen.queryByText("Your first record")).toBeNull();
  await userEvent.press(screen.getByRole("menuitem", { name: "Make a story of my favourites" }));
  expect(mockRouter.push).toHaveBeenCalledWith("/story");
});

test("skins just won are told at the top of my page, which opens where they are, and the card of my skins stays", async () => {
  jest.spyOn(api, "skins").mockResolvedValue([{ name: "doughnut", how: null, is_earned: true, is_new: true }]);
  await inApp(<Me />);
  await userEvent.press(await screen.findByRole("button", { name: "New skin. Doughnut" }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/skins", params: { kind: "records" } });
  await userEvent.press(await screen.findByRole("button", { name: "My skins. Give your records another look" }));
  expect(mockRouter.push).toHaveBeenLastCalledWith("/skins");
});

test("a guest has something to keep only after a duel, and no page to share", async () => {
  jest.spyOn(api, "weeks").mockResolvedValue([{ day: mondayOf(new Date()).toLocaleDateString("sv"), deezer_id: 700, title: "Weekly", artist: "Someone known", album_id: 700, album: "Weekly", cover_url: null }]);
  jest.spyOn(api, "me").mockResolvedValue({ ...ALICE, is_guest: true } as never);
  jest.spyOn(api, "profile").mockRejectedValue(new Error("Not found"));
  jest.spyOn(api, "playlists").mockResolvedValue([]);
  const { unmount } = await inApp(<Me />);
  await waitFor(() => expect(screen.getByText("No duel yet")).toBeOnTheScreen());
  await waitFor(() => expect(screen.getByText("Your first record")).toBeOnTheScreen());
  expect(screen.queryByRole("button", { name: "Keep it all with an account" })).toBeNull();
  expect(screen.queryByLabelText("Share my page")).toBeNull();
  await unmount();
  jest.spyOn(api, "playlists").mockResolvedValue([DIAMOND]);
  await inApp(<Me />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Keep it all with an account" })).toBeOnTheScreen());
  expect(screen.getByText("120 duels so far")).toBeOnTheScreen();
});

test("my page speaks French", async () => {
  speak("fr", FRENCH);
  jest.spyOn(api, "final").mockResolvedValue({ ...FINAL, rankings_needed: 1 });
  await inApp(<Me />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Mon numéro un\u202f: Airbag, Someone" })).toBeOnTheScreen());
  expect(screen.getByText("120 duels depuis janvier 2026")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "OK Computer, diamant" })).toBeOnTheScreen();
  expect(screen.getByText("Classe encore un album pour les choisir en finale.")).toBeOnTheScreen();
});

test("a final says who plays before its first duel, and one left halfway goes on at once", async () => {
  await inApp(<Final />);
  await waitFor(() => expect(screen.getByLabelText("Airbag, from OK Computer")).toBeOnTheScreen());
  await userEvent.press(screen.getByRole("button", { name: "Start" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Start" })).toBeNull());
});

test("one image is chosen, and its link is copied before the menu of the phone opens", async () => {
  const { useShowStory } = jest.requireActual<typeof import("@/story/show")>("@/story/show");
  const story = (name: string, label: string) => ({ name, label, alt: `What ${label} says`, key: name, question: "", draw: async () => undefined }) as Story;
  const Shows = () => {
    useShowStory()([story("top", "Your top"), story("duel", "A duel")], "https://choosy.test/i/a-token");
    return null;
  };
  await inApp(<Shows />);
  jest.mocked(drawStory).mockImplementation(async ({ name }) => `file:///${name}.jpg`);
  const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
  await inApp(<StoryScreen />);
  await userEvent.press(await screen.findByRole("tab", { name: "A duel" }));
  await waitFor(() => expect(screen.getByLabelText("What A duel says")).toBeOnTheScreen());
  await userEvent.press(screen.getByRole("button", { name: "Share the image" }));
  expect(mockCopied).toHaveBeenCalledWith("https://choosy.test/i/a-token");
  expect(share).toHaveBeenCalledWith({ url: "file:///duel.jpg" });
});

test("a closed page is opened for a day before it is sent", async () => {
  jest.spyOn(api, "me").mockResolvedValue({ ...ALICE, visibility: "private" } as never);
  const open = jest.spyOn(api, "updateMe").mockResolvedValue({ ...ALICE, visibility: "private", open_until: new Date(Date.now() + 86_000_000).toISOString() } as never);
  const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  await inApp(<Me />);
  await userEvent.press(await screen.findByRole("menuitem", { name: "Send my page" }));
  expect(share).not.toHaveBeenCalled();
  await act(async () => alert.mock.calls[0]![2]!.find(({ text }) => text === "Open it for 24 hours")!.onPress!());
  expect(open).toHaveBeenCalledWith({ open_hours: 24 });
  expect(share).toHaveBeenCalledWith({ url: expect.stringContaining("alice") }, expect.anything());
  expect(await screen.findByText(/^Open to everyone until /)).toBeOnTheScreen();
});

test("whoever left the sign-up early is asked for a name, and once whether they want the ratings", async () => {
  jest.spyOn(api, "me").mockResolvedValue({ ...ALICE, username: "Velvet Encore", has_drawn_name: true } as never);
  await inApp(<Me />);
  await userEvent.press(await screen.findByRole("button", { name: /Choose your name/ }));
  expect(mockRouter.push).toHaveBeenCalledWith("/settings/name");
  await userEvent.press(await screen.findByRole("button", { name: NUMBERS.no }));
  await waitFor(() => expect(screen.queryByRole("button", { name: NUMBERS.no })).toBeNull());
});
