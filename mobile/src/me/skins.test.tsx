import { api, session, type Skin } from "@choosy/shared/api";
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MySkins from "@/app/skins";
import { queries } from "@/device/queries";
import { inApp } from "@/test/in-app";

jest.mock("@/records/record", () => ({ Record: () => null }));
jest.mock("@/records/picture", () => ({ recordAddress: () => undefined }));
jest.mock("@/records/record-in-hand", () => ({ RecordInHand: () => null }));
jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
jest.mock("@/device/feel", () => ({ feel: { touch: jest.fn(), choice: jest.fn() } }));
jest.mock("expo-router", () => ({ useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }));

const ALICE = { user_id: 1, username: "Alice", code: "alice", avatar_url: null, avatar_design: null, record_skin: "neon", eyes_skin: null, is_guest: false };
const skin = (name: string, is_earned = true): Skin => ({ name, how: name === "classic" ? null : `How to get ${name}`, is_earned, is_new: false });

beforeEach(() => {
  session.set("a-token");
  jest.spyOn(api, "me").mockResolvedValue(ALICE as never);
});
afterEach(() => queries.clear());

test("one of each is worn as a skin is", async () => {
  jest.spyOn(api, "skins").mockResolvedValue([skin("classic"), skin("neon"), skin("gem", false)]);
  const choose = jest.spyOn(api, "chooseSkin").mockResolvedValue({ ...ALICE, record_skin: "mixed" } as never);
  await inApp(<MySkins />);
  await waitFor(() => expect(screen.getByRole("radio", { name: "Neon" })).toBeChecked());
  await userEvent.press(screen.getByRole("radio", { name: "One of each" }));
  await waitFor(() => expect(screen.getByRole("radio", { name: "One of each" })).toBeChecked());
  expect(choose.mock.calls[0]?.[0]).toBe("mixed");
  expect(screen.getByRole("radio", { name: "Neon" })).not.toBeChecked();
  expect(screen.getByText("A different skin on each record")).toBeOnTheScreen();
});

test("with a single skin, there is nothing to mix", async () => {
  jest.spyOn(api, "skins").mockResolvedValue([skin("classic"), skin("gem", false)]);
  await inApp(<MySkins />);
  await waitFor(() => expect(screen.getByRole("radio", { name: "Classic" })).toBeOnTheScreen());
  expect(screen.queryByRole("radio", { name: "One of each" })).toBeNull();
});
