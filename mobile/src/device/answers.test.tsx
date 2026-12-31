import { api, ApiError, session, type Playlist } from "@choosy/shared/api";
import { meQuery, playlistsQuery, profileQuery, toRankQuery } from "@choosy/shared/queries";
import { screen, waitFor } from "@testing-library/react-native";
import { inApp, testClient } from "@/test/in-app";
import { forgetAnswers, writeAll } from "@/device/answers";
import { keep } from "@/device/queries";
import { Home } from "@/pages/home";

jest.mock("@/records/record", () => ({ Record: () => null }));
jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
jest.mock("@/duel/deck", () => ({ Deck: () => null }));
jest.mock("@/duel/picture", () => ({ cornerOf: () => 18 }));
jest.mock("@/duel/covers", () => ({ coverImage: async () => null }));
jest.mock("@/device/player", () => ({ player: { stop: jest.fn(), subscribe: () => () => undefined, getPlayingTrackId: () => null }, useSound: jest.fn() }));
jest.mock("@/device/deezer-preview", () => ({ previewFromDeezer: async () => null }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }), useIsFocused: () => true }));
jest.mock("@/design/held", () => ({ Held: ({ children }: { children: unknown }) => children }));

const ME = { user_id: 1, username: "Me", is_guest: false } as never;
const ALBUM = { playlist_id: 1, deezer_id: 1, kind: "album", title: "Blue Room", artist: "Someone", role: "owner", nb_tracks: 10, nb_comparisons: 5, placement_progress: 0.2, nb_rounds: 0, record_progress: 0, last_duel_at: null, picture_med: null, picture_big: null } as unknown as Playlist;

/** The app, closed then opened again: nothing is left in memory. */
const opened = () => {
  writeAll();
  return keep(testClient());
};

let asked: string[];
beforeEach(() => {
  session.set("a-token");
  forgetAnswers();
  asked = [];
  // A server that never answers.
  globalThis.fetch = jest.fn((url: string) => {
    asked.push(url.replace(/^.*\/api\/v1/, ""));
    return new Promise(() => undefined);
  }) as never;
});

test("Home opens on what it showed last time, before the server says anything", async () => {
  const last = opened();
  last.setQueryData(meQuery.queryKey, ME);
  last.setQueryData(playlistsQuery.queryKey, [ALBUM]);
  last.setQueryData(toRankQuery.queryKey, { to_start: [], albums: [], mixes: [] });

  await inApp(<Home />, opened());
  // No waiting: it is there from the first drawing.
  expect(screen.getAllByText("Blue Room").length).toBeGreaterThan(0);
  expect(screen.getByHintText("Opens its ranking")).toBeOnTheScreen();
  // And asked again behind, all at once: a request that waited for another would show here as missing.
  await waitFor(() => expect(asked).toContain("/playlists"));
  expect(asked).toHaveLength(new Set(asked).size);
  // The server is far: each one more is paid at each opening. Four of them are those of the red dot, the skins are asked once for Home, the bar and my page, and one is the goal of the day.
  expect(asked.length).toBeLessThanOrEqual(16);
});

test("nobody sees what was there before them", async () => {
  const last = opened();
  last.setQueryData(playlistsQuery.queryKey, [ALBUM]);
  writeAll();
  forgetAnswers();
  await last.prefetchQuery({ ...playlistsQuery, queryFn: () => new Promise(() => undefined) as never, retry: false }).catch(() => undefined);
  const next = opened();
  void next.prefetchQuery(playlistsQuery);
  expect(next.getQueryData(playlistsQuery.queryKey)).toBeUndefined();
});

test("someone who is no longer there for me is forgotten", async () => {
  const last = opened();
  last.setQueryData(profileQuery("bob").queryKey, { user: { username: "Bob" } } as never);
  const again = opened();
  jest.spyOn(api, "profile").mockRejectedValue(new ApiError("Nobody", 404));
  await again.fetchQuery({ ...profileQuery("bob"), retry: false }).catch(() => undefined);
  const later = opened();
  void later.prefetchQuery({ ...profileQuery("bob"), queryFn: () => new Promise(() => undefined) as never });
  expect(later.getQueryData(profileQuery("bob").queryKey)).toBeUndefined();
});
