import { formatMark, popularityOf } from "@/lib/ranking";

test("a popularity reaches 10 and 0 before everyone agrees", () => {
  expect([0, 0.05, 0.5, 0.75, 0.9, 0.95, 1].map((score) => formatMark(popularityOf(score)))).toEqual(["0", "0", "5.0", "7.8", "9.4", "10", "10"]);
});
