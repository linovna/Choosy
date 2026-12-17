import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Tips } from "@/components/ui/tips";

// jsdom measures nothing.
Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0 }) as DOMRect;

const bubble = (text: string) => screen.queryAllByText(text).find((element) => !element.hasAttribute("data-tip"));
const rest = () => new Promise((resolve) => setTimeout(resolve, 400));

test("a tip shows on hover, and goes with the pointer", async () => {
  render(<><span data-tip="1,234 duels">1.2K duels</span><p>Elsewhere</p><Tips /></>);
  await userEvent.hover(screen.getByText("1.2K duels"));
  await waitFor(() => expect(bubble("1,234 duels")).toBeInTheDocument());
  await userEvent.hover(screen.getByText("Elsewhere"));
  await waitFor(() => expect(bubble("1,234 duels")).toBeUndefined());
});

test("a title only has one when it is cut", async () => {
  render(<><p data-tip="A long title">A long title</p><p>Elsewhere</p><Tips /></>);
  const title = screen.getByText("A long title");
  await userEvent.hover(title);
  await rest();
  expect(bubble("A long title")).toBeUndefined();

  vi.spyOn(title, "scrollWidth", "get").mockReturnValue(200);
  await userEvent.hover(screen.getByText("Elsewhere"));
  await userEvent.hover(title);
  await waitFor(() => expect(bubble("A long title")).toBeInTheDocument());
});
