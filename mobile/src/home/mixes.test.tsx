import { api, session, type MixSummary, type Playlist } from "@choosy/shared/api";
import { useMixes } from "@choosy/shared/mix";
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { Mixes } from "@/home/mixes";
import { inApp } from "@/test/in-app";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }), useIsFocused: () => true }));

const offer = (...mixes: MixSummary[]) => jest.spyOn(api, "toRank").mockResolvedValue({ to_start: [], albums: [], mixes });
const Offered = () => <Mixes mixes={useMixes()} />;

beforeEach(() => {
  session.set("a-token");
  jest.spyOn(api, "playlists").mockResolvedValue([1, 2, 3].map((playlist_id) => ({ playlist_id, picture_med: null }) as Playlist));
});

test("the mixes are those that the server finds enough music for", async () => {
  offer({ kind: "classic", playlist_ids: [2, 1, 3] }, { kind: "new", playlist_ids: [3, 1] });
  await inApp(<Offered />);
  await waitFor(() => expect(screen.getByText("Your mix")).toBeOnTheScreen());
  expect(screen.queryByText("Forgotten")).toBeNull();
  await userEvent.press(screen.getByRole("button", { name: /Something new/ }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/mix", params: { kind: "new" } });
});

test("a single one is one tile", async () => {
  offer({ kind: "classic", playlist_ids: [2, 1] });
  await inApp(<Offered />);
  await waitFor(() => expect(screen.getByText("Start")).toBeOnTheScreen());
  expect(screen.queryByText("Your mix")).toBeNull();
});
