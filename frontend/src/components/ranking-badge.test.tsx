import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { RankingBadge, RecordShelf } from "@/components/ranking-badge";
import { recordOf } from "@choosy/shared/ranking";

test.each([
  [0, 0, "Not ranked yet"],
  [0.004, 0, "0% ranked"],
  [0.999, 4, "99% ranked"],
  [1, 5, "gold record"],
  [1, 9, "gold record"],
  [1, 10, "platinum record"],
  [1, 20, "diamond record"],
])("a ranking at %d with %d rounds reads %s", (record_progress, nb_rounds, name) => {
  render(<RankingBadge playlist={{ record_progress, nb_rounds }} />);
  expect(screen.getByRole("img", { name })).toBeInTheDocument();
});

test("a record, the next one, and the way to it", () => {
  expect(recordOf({ nb_rounds: 15, record_progress: 0.5 })).toMatchObject({ record: "platinum", next: { name: "diamond" }, progress: 0.5 });
  expect(recordOf({ nb_rounds: 31, record_progress: 1 })).toMatchObject({ record: "diamond", next: undefined });
});

test("the shelf shows the best first, as a pile then with their number, and nothing without a record", () => {
  const { container, rerender } = render(<RecordShelf found={[]} records={{ gold: 12, platinum: 0, diamond: 2 }} />);
  expect(screen.getAllByRole("listitem").map((item) => item.dataset.tip)).toEqual(["2 diamond records", "12 gold records"]);
  expect(container.querySelectorAll(".record-iridescent")).toHaveLength(2);
  expect(container.querySelectorAll(".record-gold")).toHaveLength(3);
  expect(screen.getByText("12")).toBeInTheDocument();
  rerender(<RecordShelf found={[]} records={{ gold: 0, platinum: 0, diamond: 0 }} />);
  expect(container).toBeEmptyDOMElement();
});

test("a ring and its figure before gold, then the record; the ring goes with the last one", () => {
  const { container, rerender } = render(<RankingBadge playlist={{ nb_rounds: 0, record_progress: 0.4 }} />);
  expect(screen.getByText("40")).toBeInTheDocument();
  rerender(<RankingBadge playlist={{ nb_rounds: 5, record_progress: 0 }} />);
  expect(screen.queryByText("40")).not.toBeInTheDocument();
  expect(container.querySelector(".record-gold")).toBeInTheDocument();
  expect(container.querySelector("circle")).toBeInTheDocument();
  rerender(<RankingBadge playlist={{ nb_rounds: 20, record_progress: 1 }} />);
  expect(container.querySelector("circle")).not.toBeInTheDocument();
});
