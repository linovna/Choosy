import { render, screen } from "@testing-library/react-native";
import { Pressable, Text } from "react-native";
import { Held } from "@/design/held";

// What the link does to what it holds: its touch is added, and the style is taken for an object.
jest.mock("expo-router", () => {
  const { cloneElement } = require("react");
  const Link = ({ children }: { children: unknown[] }) => children[0];
  Link.Trigger = ({ children }: { children: { props: { style?: object } } }) => cloneElement(children, { accessibilityHint: "opens", style: { ...children.props.style } });
  Link.Menu = () => null;
  return { Link };
});
jest.mock("@/device/ahead", () => ({ ahead: { to: jest.fn() } }));

test("what is held keeps its layout, even one that depends on the touch, and gets the touch of the link", async () => {
  await render(
    <Held href="/" choices={[]}>
      <Pressable accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", opacity: pressed ? 0.5 : 1 })}>
        <Text>Album</Text>
      </Pressable>
    </Held>,
  );
  const held = screen.getByRole("button");
  expect(held).toHaveStyle({ flexDirection: "row", opacity: 1 });
  expect(held.props.accessibilityHint).toBe("opens");
});
