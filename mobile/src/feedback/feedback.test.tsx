import { api, session, type Playlist } from "@choosy/shared/api";
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import Settings from "@/app/settings";
import WriteFeedback from "@/app/settings/feedback";
import { IdeaInvitation } from "@/feedback/idea-invitation";
import { inApp } from "@/test/in-app";

const mockRouter = { canGoBack: () => true, back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
let mockKind = "idea";
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => ({ kind: mockKind }) }));

jest.mock("@/device/player", () => ({ player: { stop: jest.fn() } }));

const LINE = { name: "An idea to make Choosy better?" };
const ranked = (nb_comparisons: number) => jest.spyOn(api, "playlists").mockResolvedValue([{ playlist_id: 1, nb_comparisons }, { playlist_id: 2, nb_comparisons: 40 }] as Playlist[]);

beforeEach(() => {
  session.set("a-token");
  jest.clearAllMocks();
});

test("a guest finds both ways to write in the settings", async () => {
  ranked(0);
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, username: "Guest", is_guest: true, visibility: "public" } as never);
  await inApp(<Settings />);
  await waitFor(() => expect(screen.getByText("Get help")).toBeOnTheScreen());
  await userEvent.press(screen.getByText("Suggest an idea"));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/settings/feedback", params: { kind: "idea" } });
});

test("a problem is sent, thanked for, and the email is there for an answer", async () => {
  mockKind = "problem";
  const send = jest.spyOn(api, "sendFeedback").mockResolvedValue(null);
  await inApp(<WriteFeedback />);
  expect(screen.getByRole("link", { name: /^Need an answer\? Write to / })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  await userEvent.type(screen.getByLabelText("What does not work?"), " No sound ");
  await userEvent.press(screen.getByRole("button", { name: "Send" }));
  await waitFor(() => expect(screen.getByText("Thank you")).toBeOnTheScreen());
  expect(send).toHaveBeenCalledWith({ kind: "problem", words: "No sound" });
  await userEvent.press(screen.getByRole("button", { name: "Done" }));
  expect(mockRouter.back).toHaveBeenCalled();
});

test("an idea is asked for after enough duels, stays until refused, then leaves for long", async () => {
  ranked(59);
  const few = await inApp(<IdeaInvitation />);
  await waitFor(() => expect(api.playlists).toHaveBeenCalled());
  expect(screen.queryByRole("button", LINE)).toBeNull();
  await few.unmount();

  ranked(60);
  const enough = await inApp(<IdeaInvitation />);
  await waitFor(() => expect(screen.getByRole("button", LINE)).toBeOnTheScreen());
  await userEvent.press(screen.getByRole("button", { name: "No idea for now" }));
  expect(screen.queryByRole("button", LINE)).toBeNull();
  await enough.unmount();

  jest.mocked(api.playlists).mockClear();
  await inApp(<IdeaInvitation />);
  await waitFor(() => expect(api.playlists).toHaveBeenCalled());
  expect(screen.queryByRole("button", LINE)).toBeNull();
});
