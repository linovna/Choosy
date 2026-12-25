import { screen, userEvent } from "@testing-library/react-native";
import { use, useImperativeHandle } from "react";
import { Words } from "@/design/words";
import { PageScroll } from "@/pages/page-scroll";
import { Pager, type PageOf } from "@/pages/pager";
import { inApp } from "@/test/in-app";

const toTop = jest.fn();
function Second() {
  useImperativeHandle(use(PageScroll), () => toTop);
  return <Words>The second page</Words>;
}
const PAGES: PageOf[] = [
  { name: "First", icon: "home", Page: () => <Words>The first page</Words> },
  { name: "Second", icon: "music", Page: Second },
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
