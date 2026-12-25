import { api, session, type MatchupResult, type Pair, type Playlist, type RankedTrack } from "@choosy/shared/api";
import { act, fireEvent, screen, userEvent, waitFor } from "@testing-library/react-native";
import { inApp } from "@/test/in-app";
import Duel from "@/app/duel/[id]";

// Drawn by the graphics card, or heard.
jest.mock("@/duel/picture", () => ({ CardPicture: () => null, cornerOf: () => 30 }));
jest.mock("@/duel/covers", () => ({ coverImage: async () => null, useCoverImage: () => null }));
jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
jest.mock("@/records/record-in-hand", () => ({ RecordInHand: () => null }));
jest.mock("@/device/player", () => ({
  player: { toggle: jest.fn(), stop: jest.fn(), subscribe: () => () => undefined, getPlayingTrackId: () => null },
  usePreviewStatus: () => "idle",
  releaseSound: jest.fn(),
}));
jest.mock("@/story/draw", () => ({ drawChallenge: async () => "file:///record.jpg" }));
jest.mock("@/device/deezer-preview", () => ({ previewFromDeezer: async () => null }));
jest.mock("@/device/feel", () => ({ feel: { touch: jest.fn(), choice: jest.fn(), win: jest.fn() } }));
const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => ({ id: "7" }), useIsFocused: () => true }));

const song = (track_id: number) => ({ track: { track_id, title: `Song ${track_id}`, artist: "Someone", preview_url: "https://p.test", cover: null }, elo_rating: 1000, matches_played: 1 }) as unknown as RankedTrack;
const pair = (a: number, b: number) => ({ track_a: song(a), track_b: song(b) }) as unknown as Pair;
const ALBUM = { playlist_id: 7, title: "An album", kind: "album", nb_tracks: 8, nb_comparisons: 4, placement_progress: 0.2, nb_rounds: 0, record_progress: 0.2, picture_med: null } as unknown as Playlist;

const sent = jest.spyOn(api, "submitResult");
beforeEach(() => {
  session.set("a-token");
  let count = 0;
  jest.spyOn(api, "playlists").mockResolvedValue([ALBUM]);
  jest.spyOn(api, "playlist").mockResolvedValue(ALBUM);
  jest.spyOn(api, "playlistTracks").mockResolvedValue([1, 2, 3].map(song));
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: true } as never);
  jest.spyOn(api, "nextMatchup").mockImplementation(async (id) => {
    count++;
    return { ...pair(count * 2 - 1, count * 2), playlist_id: id, dose_done: count === 3 };
  });
  sent.mockReset().mockResolvedValue({ comparison_id: 1, result: "A", nb_comparisons: 5, placement_progress: 0.25, nb_rounds: 0, record_progress: 0.25, next: null } as unknown as MatchupResult);
});

const choose = (title: string, how: "choose" | "strong") => fireEvent(screen.getByRole("button", { name: title }), "accessibilityAction", { nativeEvent: { actionName: how } });

test("a song chosen leaves for the server, the next duel comes, and the pause suggests something else", async () => {
  await inApp(<Duel />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Song 1" })).toBeOnTheScreen());
  expect(screen.getByText("Tap to listen, swipe to choose")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();

  await choose("Song 2", "strong");
  await waitFor(() => expect(sent).toHaveBeenCalledWith(expect.objectContaining({ track_a_id: 1, track_b_id: 2, result: "B+" })));
  // The result goes by itself.
  await waitFor(() => expect(screen.getByRole("button", { name: "Song 3" })).toBeOnTheScreen(), { timeout: 3000 });
  expect(screen.queryByText("Tap to listen, swipe to choose")).toBeNull();

  const user = userEvent.setup();
  await user.press(screen.getByRole("button", { name: "Equal" }));
  await waitFor(() => expect(screen.getByText("Let An album rest")).toBeOnTheScreen(), { timeout: 3000 });
  await user.press(screen.getByRole("button", { name: "Keep going" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Song 5" })).toBeOnTheScreen());
  await act(async () => undefined);
});
