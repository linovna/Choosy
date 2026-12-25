import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { RankingBadge, RecordShelf } from "@/components/ranking-badge";
import { recordOf } from "@/lib/ranking";

test.each([
  [0, 0, "Not ranked yet"],
  [0.004, 0, "0% ranked"],
  [0.999, 4, "99% ranked"],
  [1, 5, "gold record"],
  [1, 9, "gold record"],
  [1, 10, "platinum record"],
  [1, 20, "diamond record"],
])("a ranking at %d with %d rounds reads %s", (placement_progress, nb_rounds, name) => {
  render(<RankingBadge playlist={{ placement_progress, nb_rounds }} />);
  expect(screen.getByRole("img", { name })).toBeInTheDocument();
});

test("the way to the next record starts again from zero", () => {
  expect(recordOf({ placement_progress: 1, nb_rounds: 5 }).progress).toBe(0);
  expect(recordOf({ placement_progress: 1, nb_rounds: 15 })).toMatchObject({ record: "platinum", next: { name: "diamond" }, progress: 0.5 });
  expect(recordOf({ placement_progress: 1, nb_rounds: 31 })).toMatchObject({ record: "diamond", next: undefined });
});

test("the shelf shows the best first, as a pile then with their number, and nothing without a record", () => {
  const { container, rerender } = render(<RecordShelf records={{ gold: 12, platinum: 0, diamond: 2 }} />);
  expect(screen.getAllByRole("listitem").map((item) => item.dataset.tip)).toEqual(["2 diamond records", "12 gold records"]);
  expect(container.querySelectorAll(".record-iridescent")).toHaveLength(2);
  expect(container.querySelectorAll(".record-gold")).toHaveLength(3);
  expect(screen.getByText("12")).toBeInTheDocument();
  rerender(<RecordShelf records={{ gold: 0, platinum: 0, diamond: 0 }} />);
  expect(container).toBeEmptyDOMElement();
});

test("a black record before gold, then the record; the ring goes with the last one", () => {
  const { container, rerender } = render(<RankingBadge playlist={{ placement_progress: 0, nb_rounds: 0 }} />);
  expect(container.querySelector(".record-vinyl")).toBeInTheDocument();
  rerender(<RankingBadge playlist={{ placement_progress: 1, nb_rounds: 5 }} />);
  expect(container.querySelector(".record-vinyl")).not.toBeInTheDocument();
  expect(container.querySelector(".record-gold")).toBeInTheDocument();
  expect(container.querySelector("circle")).toBeInTheDocument();
  rerender(<RankingBadge playlist={{ placement_progress: 1, nb_rounds: 20 }} />);
  expect(container.querySelector("circle")).not.toBeInTheDocument();
});

test("on the page of the ranking, the figure takes the place of the black record", () => {
  const { container } = render(<RankingBadge isMain playlist={{ placement_progress: 0.4, nb_rounds: 0 }} />);
  expect(container.querySelector(".record-vinyl")).not.toBeInTheDocument();
  expect(screen.getByText("40")).toBeInTheDocument();
});
