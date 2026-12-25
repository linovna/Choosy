import "@/device/connect";
import { api, session } from "@choosy/shared/api";
import { act, waitFor } from "@testing-library/react-native";
import * as Notifications from "expo-notifications";
import { Notices } from "@/device/notices";
import { signOut } from "@/device/sign-out";
import { inApp } from "@/test/in-app";

jest.mock("@/device/player", () => ({ player: { stop: jest.fn() } }));
const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush, canDismiss: () => false }) }));

beforeEach(() => {
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, is_guest: false } as never);
  jest.spyOn(api, "rememberDevice").mockReset().mockResolvedValue(null);
  jest.spyOn(api, "forgetDevice").mockReset().mockResolvedValue(null);
  session.set("someone");
});

test("the server learns where this phone is once the system said yes, and forgets it before signing out", async () => {
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted: true, canAskAgain: true } as never);
  await inApp(<Notices />);
  await waitFor(() => expect(api.rememberDevice).toHaveBeenCalledWith("a".repeat(64), expect.any(Boolean)));
  await act(async () => signOut());
  expect(api.forgetDevice).toHaveBeenCalledWith("a".repeat(64));
});

test("a notice opens what it talks about", async () => {
  jest.mocked(Notifications.useLastNotificationResponse).mockReturnValue({ notification: { request: { content: { data: { path: "/i/abc12345/everyone?person=26" } } } } } as never);
  await inApp(<Notices />);
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/reveal/abc12345?person=26"));
});
