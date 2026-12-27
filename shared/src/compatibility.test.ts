import { expect, test } from "vitest";
import { verdict } from "./compatibility";

test("the words follow the percentage as it is shown", () => {
  expect(verdict(1)).toBe("Wanna get married?");
  expect(verdict(0.895)).toBe("Wanna get married?");
  expect(verdict(0.894)).toBe("Soulmates");
  expect(verdict(0.74)).toBe("On the same wavelength");
  expect(verdict(0.5)).toBe("It could go either way");
  expect(verdict(0.49)).toBe("To each their own");
  expect(verdict(0.29)).toBe("Opposites attract");
  expect(verdict(0)).toBe("Opposites attract");
});
