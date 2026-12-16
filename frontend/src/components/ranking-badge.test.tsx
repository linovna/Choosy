import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { RankingBadge } from "@/components/ranking-badge";

test.each([
  [0, "Not ranked yet"],
  [0.004, "0% ranked"],
  [0.999, "99% ranked"],
  [1, "Fully ranked"],
])("a ranking at %d reads %s", (value, name) => {
  render(<RankingBadge value={value} />);
  expect(screen.getByRole("img", { name })).toBeInTheDocument();
});
