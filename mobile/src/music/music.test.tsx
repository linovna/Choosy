import { api, session, type Playlist } from "@choosy/shared/api";
import { FRENCH } from "@choosy/shared/fr/french";
import { speak } from "@choosy/shared/i18n";
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { inApp } from "@/test/in-app";
import { listed } from "@/music/filters";
import { Music } from "@/pages/music";

jest.mock("@/design/menu", () => ({ Menu: require("@/test/no-native").OpenMenu }));
jest.mock("@/design/held", () => ({ Held: ({ children }: { children: unknown }) => children }));
jest.mock("@/records/record", () => ({ Record: () => null }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));

const music = (playlist_id: number, title: string, more: Partial<Playlist> = {}) =>
  ({ playlist_id, title, kind: "album", artist: "Someone", creator: null, nb_tracks: 10, nb_comparisons: 0, placement_progress: 0, nb_rounds: 0, record_progress: 0, picture_med: null, picture_big: null, last_duel_at: null, ...more }) as Playlist;
const MINE = [
  music(1, "Fresh"),
  music(2, "Begun", { nb_comparisons: 5, placement_progress: 0.2, last_duel_at: "2026-12-01" }),
  music(3, "Golden", { nb_comparisons: 40, placement_progress: 1, nb_rounds: 9, record_progress: 0.8, last_duel_at: "2026-11-01" }),
  music(4, "Done", { nb_comparisons: 200, placement_progress: 1, nb_rounds: 25, record_progress: 1, last_duel_at: "2026-10-01" }),
];

test("the closest to a record first, then those to begin, then those with nothing left to win", () => {
  expect(listed(MINE, { order: "closest", kind: null, step: null }).map((p) => p.title)).toEqual(["Golden", "Begun", "Fresh", "Done"]);
  expect(listed(MINE, { order: "last", kind: null, step: null }).map((p) => p.title)).toEqual(["Begun", "Golden", "Done", "Fresh"]);
});

test("what is archived shows only among the archived ones", async () => {
  session.set("a-token");
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: false } as never);
  jest.spyOn(api, "playlists").mockResolvedValue([...MINE, music(5, "Put aside", { is_archived: true })]);
  await inApp(<Music />);
  await waitFor(() => expect(screen.getByText("Fresh")).toBeOnTheScreen());
  expect(screen.queryByText("Put aside")).toBeNull();
  await userEvent.press(screen.getByRole("menuitem", { name: "Archived" }));
  expect(screen.getByText("Put aside")).toBeOnTheScreen();
  expect(screen.queryByText("Fresh")).toBeNull();
});

test("a line archives its ranking from its menu, and leaves the list", async () => {
  session.set("a-token");
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: false } as never);
  let kept = MINE;
  jest.spyOn(api, "playlists").mockImplementation(async () => kept);
  const update = jest.spyOn(api, "updatePlaylist").mockImplementation(async (id, change) => {
    kept = kept.map((p) => (p.playlist_id === id ? ({ ...p, ...change } as Playlist) : p));
    return kept.find((p) => p.playlist_id === id)!;
  });
  await inApp(<Music />);
  await waitFor(() => expect(screen.getByText("Fresh")).toBeOnTheScreen());
  const { playlist_id } = MINE.find((p) => p.title === "Fresh")!;
  await userEvent.press(screen.getAllByRole("menuitem", { name: "Archive" })[listed(MINE, { order: "last", kind: null, step: null }).findIndex((p) => p.playlist_id === playlist_id)]!);
  expect(update).toHaveBeenCalledWith(playlist_id, { is_archived: true });
  await waitFor(() => expect(screen.queryByText("Fresh")).toBeNull());
});

test("a filter leaves some lines, and the search finds a song", async () => {
  session.set("a-token");
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: false } as never);
  jest.spyOn(api, "playlists").mockResolvedValue(MINE);
  jest.spyOn(api, "searchSongs").mockResolvedValue([{ playlist_id: 3, title: "A hidden song", artist: "Someone", place: 2 }]);
  await inApp(<Music />);
  await waitFor(() => expect(screen.getByText("Fresh")).toBeOnTheScreen());
  expect(screen.getByRole("menuitem", { name: "Platinum" })).toBeDisabled();
  await userEvent.press(screen.getByRole("menuitem", { name: "Gold" }));
  expect(screen.queryByText("Fresh")).toBeNull();
  expect(screen.getByText("Golden")).toBeOnTheScreen();

  await userEvent.press(screen.getByRole("button", { name: "Search my music" }));
  await userEvent.type(screen.getByLabelText("Search my music"), "hidden");
  await waitFor(() => expect(screen.getByText("A hidden song, 2nd")).toBeOnTheScreen());
  await userEvent.type(screen.getByLabelText("Search my music"), " nowhere");
  expect(screen.queryByText("Fresh")).toBeNull();
});

test("in French, a list says what is a playlist, and of whom", async () => {
  speak("fr", FRENCH);
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: false } as never);
  jest.spyOn(api, "playlists").mockResolvedValue([music(5, "Soirée", { kind: "playlist", artist: null, creator: "Ana" })]);
  await inApp(<Music />);
  expect(await screen.findByText("Playlist d’Ana, 10 titres")).toBeOnTheScreen();
  expect(screen.getByRole("menuitem", { name: "Proches d’un disque" })).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "Chercher dans ma musique" }));
  await userEvent.type(screen.getByLabelText("Chercher dans ma musique"), "rien");
  expect(await screen.findByText("Rien pour «\u202frien\u202f» dans ta musique")).toBeOnTheScreen();
  speak("en");
});
