import { MOODS } from "@choosy/shared/mascot";
import { screen } from "@testing-library/react-native";
import kept from "expo-sqlite/kv-store";
import { makeMutable } from "react-native-reanimated";
import { moodsInTurn, TheEnd } from "@/home/the-end";
import { inApp } from "@/test/in-app";

jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));

test("touching the eyes shows every mood before one comes back, and never the same twice in a row", () => {
  const next = moodsInTurn();
  const played = Array.from({ length: 200 }, next);
  expect(new Set(played.slice(0, MOODS.length)).size).toBe(MOODS.length);
  played.forEach((mood, i) => expect(mood).not.toBe(played[i - 1]));
});

test("the eyes are only there once they were found", async () => {
  const page = { isSeen: true, beyond: makeMutable(0), isHeld: makeMutable(false), toEnd: jest.fn() };
  const { unmount } = await inApp(<TheEnd {...page} />);
  expect(screen.queryByText("That’s all for now")).toBeNull();
  await unmount();
  kept.setItemSync("eyes-found", "yes");
  await inApp(<TheEnd {...page} />);
  expect(screen.getByText("That’s all for now")).toBeOnTheScreen();
});
