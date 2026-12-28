import { useQuery } from "@tanstack/react-query";
import { act, render, screen, userEvent } from "@testing-library/react-native";
import { Component, type ReactNode } from "react";
import { Text } from "react-native";
import { writeAll } from "@/device/answers";
import { queries } from "@/device/queries";
import { Broken } from "@/design/broken";

jest.mock("expo-splash-screen", () => ({ hide: jest.fn() }));

/** What the router puts around the app. */
class Boundary extends Component<{ children: ReactNode }, { error?: Error }> {
  override state: { error?: Error } = {};
  static getDerivedStateFromError = (error: Error) => ({ error });
  retry = async () => this.setState({ error: undefined });
  override render() {
    return this.state.error ? <Broken retry={this.retry} /> : this.props.children;
  }
}

const KEY = ["home-today"];
/** A screen that expects something else from an answer than what the phone has kept. */
function Page() {
  const { data } = useQuery<{ moves: string[] }>({ queryKey: KEY, queryFn: () => new Promise(() => undefined) }, queries);
  return <Text>{data ? data.moves.join() : "Nothing yet"}</Text>;
}
const Failing = () => {
  throw new Error("Always");
};

test("an answer that a screen cannot read is forgotten, and the app starts again by itself; the second time, it says so", async () => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  queries.setQueryData(KEY, { top: ["Old"] });
  writeAll();
  queries.clear();
  const { unmount } = await render(<Boundary><Page /></Boundary>);
  await act(async () => undefined);
  expect(screen.getByText("Nothing yet")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  await unmount();

  await render(<Boundary><Failing /></Boundary>);
  await act(async () => undefined);
  await userEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(screen.getByText("This page stopped working. Reloading usually fixes it.")).toBeOnTheScreen();
});
