import "@/device/connect";
import { api } from "@choosy/shared/api";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { Linking } from "react-native";
import { Update } from "@/design/update";
import { inApp } from "@/test/in-app";

jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { version: "1.2.0" } } }));
jest.mock("expo-device", () => ({ modelId: "iPhone19,4" }));

test("a version that the server refuses says so, and opens the App Store", async () => {
  const answer = (status: number) => ({ ok: status < 400, status, headers: new Headers(), json: async () => ({ detail: "Update Choosy to go on" }) }) as unknown as Response;
  const fetched = jest.spyOn(global, "fetch").mockResolvedValue(answer(500));
  const opened = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  await inApp(<Update store="https://apps.apple.com/app/id1" />);

  await act(() => api.me().catch(() => undefined));
  expect(screen.queryByText("Time to update")).toBeNull();
  expect(fetched.mock.calls[0]![1]!.headers).toMatchObject({ "X-App-Version": "1.2.0", "X-Device-Model": "iPhone19,4" });

  fetched.mockResolvedValue(answer(426));
  await act(() => api.me().catch(() => undefined));
  await fireEvent.press(screen.getByText("Update"));
  expect(opened).toHaveBeenCalledWith("https://apps.apple.com/app/id1");
});
