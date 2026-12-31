import { screen, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";
import { api, session, type Playlist } from "@choosy/shared/api";
import { useRankingStories } from "@/story/ranking";
import { inApp } from "@/test/in-app";

jest.mock("@/story/show", () => ({ useShowStory: () => jest.fn() }));
jest.mock("@choosy/shared/ranking-stories", () => ({ storiesOf: () => [{}] }));
jest.mock("@choosy/shared/weekly-album", () => ({ useWeeklyAlbum: () => ({}) }));

const begun = { playlist_id: 7, role: "owner", nb_comparisons: 9, nb_rounds: 0, record_progress: 0.4 } as unknown as Playlist;
const won = { ...begun, playlist_id: 8, nb_rounds: 30, record_progress: 1 } as unknown as Playlist;
const Offer = () => <Text>{useRankingStories(begun) ? "a story" : "no story"}</Text>;

test("a story is offered from the first record on, not to someone who has just begun", async () => {
  session.set("a-token");
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1 } as never);
  jest.spyOn(api, "playlistTracks").mockResolvedValue([]);
  const mine = jest.spyOn(api, "playlists").mockResolvedValue([begun]);
  const { unmount } = await inApp(<Offer />);
  await waitFor(() => expect(mine).toHaveBeenCalled());
  expect(screen.getByText("no story")).toBeOnTheScreen();
  await unmount();
  mine.mockResolvedValue([begun, won]);
  await inApp(<Offer />);
  expect(await screen.findByText("a story")).toBeOnTheScreen();
});
