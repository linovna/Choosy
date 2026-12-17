import { expect, test } from "vitest";
import { titleOf } from "@/lib/pages-behind";

test("the title of a page, without the name of the app", () => {
  expect(titleOf("Abbey Road · Choosy")).toBe("Abbey Road");
  expect(titleOf("Which do you prefer? · Abbey Road")).toBe("Abbey Road");
  expect(titleOf("Choosy")).toBe("Home");
});
