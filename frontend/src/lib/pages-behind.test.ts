import { expect, test } from "vitest";
import { isBefore, titleOf } from "@/lib/pages-behind";

test("the title of a page, without the name of the app", () => {
  expect(titleOf("Abbey Road · Choosy")).toBe("Abbey Road");
  expect(titleOf("Which do you prefer? · Abbey Road")).toBe("Abbey Road");
  expect(titleOf("Choosy")).toBe("Home");
});

test("the page before is known by its address, whatever its search", () => {
  sessionStorage.setItem("choosy_pages_behind", JSON.stringify({ 0: { title: "Les colocs", path: "/groups/coloc" } }));
  window.history.replaceState({ idx: 1 }, "");
  expect(isBefore("/groups/coloc?tab=members")).toBe(true);
  expect(isBefore("/groups/coloc/rankings")).toBe(false);
  // Opened on this page: nothing is behind.
  window.history.replaceState({ idx: 0 }, "");
  expect(isBefore("/groups/coloc")).toBe(false);
});
