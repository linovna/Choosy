import { api, session, type Playlist } from "@choosy/shared/api";
import { duelsLeft } from "@choosy/shared/ranking";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { inApp } from "@/test/in-app";
import { came, willCome } from "@/music/coming";
import { Home } from "@/pages/home";

jest.mock("@/records/record", () => ({ Record: () => null }));
jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
jest.mock("@/duel/deck", () => ({ Deck: () => null }));
jest.mock("@/duel/picture", () => ({ cornerOf: () => 18 }));
jest.mock("@/duel/covers", () => ({ coverImage: async () => null }));
jest.mock("@/device/player", () => ({ player: { stop: jest.fn(), subscribe: () => () => undefined, getPlayingTrackId: () => null }, useSound: jest.fn() }));
jest.mock("@/device/deezer-preview", () => ({ previewFromDeezer: async () => null }));
const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }), useIsFocused: () => true }));
jest.mock("@/design/held", () => ({ Held: ({ children }: { children: unknown }) => children }));

const lina = { user_id: 2, username: "Lina", avatar_url: null, avatar_design: null, code: "lina", record_skin: null };
const album = (playlist_id: number, over: Partial<Playlist> = {}) =>
  ({ playlist_id, deezer_id: playlist_id, kind: "album", title: `Album ${playlist_id}`, artist: "Someone", role: "owner", nb_members: 0, nb_tracks: 10, nb_comparisons: 0, placement_progress: 0, nb_rounds: 0, record_progress: 0, last_duel_at: null, picture_med: null, picture_big: null, ...over }) as unknown as Playlist;

beforeEach(() => {
  session.set("a-token");
  mockPush.mockReset();
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, username: "Me", is_guest: false } as never);
  jest.spyOn(api, "toRank").mockResolvedValue({ to_start: [], albums: [] });
  jest.spyOn(api, "nextMatchup").mockReturnValue(new Promise(() => undefined));
  jest.spyOn(api, "friendRankings").mockResolvedValue([{ ...lina, playlist_id: 9, nb_comparisons: 30, placement_progress: 1 } as never]);
  jest.spyOn(api, "asks").mockResolvedValue({ received: [], sent: [] });
  jest.spyOn(api, "friendActivityInMine").mockReset().mockResolvedValue([]);
  jest.spyOn(api, "clearestFavourite").mockResolvedValue(null);
});

test("what is under way comes first, and what friends ranked leads to theirs next to mine", async () => {
  const near = album(2, { nb_comparisons: 40, placement_progress: 0.9 });
  jest.spyOn(api, "playlists").mockResolvedValue([album(1, { nb_comparisons: 5, placement_progress: 0.2 }), near]);
  jest.spyOn(api, "friendActivityInMine").mockResolvedValue([{ kind: "album", deezer_id: 1, title: "Album 1", artist: "Someone", picture_med: null, picture_big: null, playlist_id: 9, friends: [lina], nb_friends: 1, compatibility: 0.834 }]);
  await inApp(<Home />);
  await waitFor(() => expect(screen.getByText("Lina ranked Album 1")).toBeOnTheScreen());
  expect(screen.getByText("83% alike on it")).toBeOnTheScreen();
  await waitFor(() => expect(screen.getByText("Lina ranked it")).toBeOnTheScreen());
  // The closest to its record.
  expect(screen.getByText(`${duelsLeft(near)} duels to gold`)).toBeOnTheScreen();
  const user = userEvent.setup();
  await user.press(screen.getByRole("button", { name: /Lina ranked Album 1/ }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/ranking/[id]", params: { id: 1, with: 2 } });
});

test("someone new only sees what has something to say", async () => {
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, username: "Guest", is_guest: true } as never);
  jest.spyOn(api, "playlists").mockResolvedValue([]);
  await inApp(<Home />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Pick albums" })).toBeOnTheScreen());
  expect(screen.getByText("Album of the week")).toBeOnTheScreen();
  for (const part of ["Your next duel", "Mix", "New from your friends", "Your clearest favourite"]) expect(screen.queryByText(part)).toBeNull();
  expect(api.friendActivityInMine).not.toHaveBeenCalled();
});

test("someone new finds what they picked, the first duel first, while the rest is being added", async () => {
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, username: "Guest", is_guest: true } as never);
  // The server gives the last one added first.
  jest.spyOn(api, "playlists").mockResolvedValue([album(2), album(1)]);
  const pick = { kind: "album", id: 3, title: "Album 3" } as const;
  willCome([pick]);
  await inApp(<Home />);
  await waitFor(() => expect(screen.getByText("Your first duel")).toBeOnTheScreen());
  const names = screen.getAllByText(/^(Album \d|Your first duel|Album of the week)$/).map((text) => text.props.children);
  expect(names).toEqual(["Album 1", "Album 2", "Album 3", "Your first duel", "Album 1", "Album of the week"]);
  expect(screen.getByLabelText("Album 3, being added")).toBeOnTheScreen();
  expect(screen.queryByLabelText(/^Your mix/)).toBeNull();
  await act(async () => came(pick));
  expect(screen.queryByText("Album 3")).toBeNull();
});
