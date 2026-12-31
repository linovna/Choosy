import { api, session } from "@choosy/shared/api";
import { phrase } from "@choosy/shared/i18n";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { use, useImperativeHandle } from "react";
import { Words } from "@/design/words";
import { lessons } from "@/duel/lessons";
import { PageScroll } from "@/pages/page-scroll";
import { Pager, type PageOf } from "@/pages/pager";
import { inApp } from "@/test/in-app";

jest.mock("expo-router", () => ({ useIsFocused: () => true }));
const toTop = jest.fn();
function Second() {
  useImperativeHandle(use(PageScroll), () => toTop);
  return <Words>The second page</Words>;
}
const PAGES: PageOf[] = [
  { id: "First", title: phrase("First"), icon: "home", Page: () => <Words>The first page</Words> },
  { id: "Second", title: phrase("Second"), icon: "music", Page: Second },
];

test("the bar opens a page; a second touch on its name goes back to its top", async () => {
  jest.useFakeTimers();
  const user = userEvent.setup();
  await inApp(<Pager pages={PAGES} />);
  expect(screen.getByRole("tab", { name: "First" })).toBeSelected();
  expect(screen.getByText("The first page")).toBeOnTheScreen();
  expect(screen.queryByText("The second page")).toBeNull();

  await user.press(screen.getByRole("tab", { name: "Second" }));
  expect(screen.getByRole("tab", { name: "Second" })).toBeSelected();
  expect(screen.getByText("The second page")).toBeOnTheScreen();
  expect(toTop).not.toHaveBeenCalled();

  await user.press(screen.getByRole("tab", { name: "Second" }));
  expect(toTop).toHaveBeenCalledTimes(1);
});

test("the same red says where the skins just won are", async () => {
  session.set("a-token");
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, is_guest: true, record_skin: null, eyes_skin: null } as never);
  jest.spyOn(api, "skins").mockResolvedValue(["doughnut", "eyes-lava"].map((name) => ({ name, how: null, is_earned: true, is_new: true })));
  await inApp(<Pager pages={[PAGES[0]!, { ...PAGES[1]!, hasSkins: true }]} />);
  await waitFor(() => expect(screen.getByRole("tab", { name: "Second" })).toHaveAccessibilityValue({ text: "2 new skins" }));
  expect(screen.getByText("2")).toBeOnTheScreen();
  expect(screen.getByRole("tab", { name: "First" })).not.toHaveAccessibilityValue({ text: "2 new skins" });
});

test("a red number says where someone waits for me", async () => {
  session.set("a-token");
  const person = { user_id: 2, username: "Lina" };
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, is_guest: false } as never);
  jest.spyOn(api, "inviteNews").mockResolvedValue([{ people: [person, { user_id: 3 }] }] as never);
  jest.spyOn(api, "friends").mockResolvedValue({ friends: [], received: [person], sent: [] } as never);
  jest.spyOn(api, "asks").mockResolvedValue({ received: [], sent: [person] } as never);
  jest.spyOn(api, "groupInvites").mockResolvedValue([]);
  await inApp(<Pager pages={[{ ...PAGES[0]!, waits: "answers" }, { ...PAGES[1]!, waits: "people" }]} />);
  await waitFor(() => expect(screen.getByRole("tab", { name: "First" })).toHaveAccessibilityValue({ text: "2 new" }));
  expect(screen.getByRole("tab", { name: "Second" })).toHaveAccessibilityValue({ text: "1 new" });
  expect(screen.getByText("2")).toBeOnTheScreen();
});

test("someone new who has played is told once that a finger changes page", async () => {
  jest.useFakeTimers();
  const words = "Swipe to the side to change page";
  const { unmount } = await inApp(<Pager pages={PAGES} />);
  await act(async () => jest.advanceTimersByTime(3000));
  // Not before the first duels.
  expect(screen.queryByText(words)).toBeNull();
  await unmount();
  for (const id of [1, 2]) lessons.chose(id, true);
  const again = await inApp(<Pager pages={PAGES} />);
  await act(async () => jest.advanceTimersByTime(3000));
  expect(screen.getByText(words)).toBeOnTheScreen();
  await act(async () => jest.advanceTimersByTime(6000));
  expect(screen.queryByText(words)).toBeNull();
  await again.unmount();
  await inApp(<Pager pages={PAGES} />);
  await act(async () => jest.advanceTimersByTime(3000));
  expect(screen.queryByText(words)).toBeNull();
  jest.useRealTimers();
});
