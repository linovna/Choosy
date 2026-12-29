import { expect, test } from "vitest";
import { deezerIdIn } from "./kinds";

test("the number of an account is read alone or after its name, and never in a link", () => {
  expect(deezerIdIn(" 5123 ")).toBe(5123);
  expect(deezerIdIn("Identifiant : 5123")).toBe(5123);
  for (const text of ["", "Nova", "1989 (Taylor's Version)", "https://www.deezer.com/fr/profile/5123"]) expect(deezerIdIn(text)).toBeUndefined();
});
