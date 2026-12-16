import { expect, it } from "vitest";
import { isCompleteEmail } from "./email";

it.each(["lea@example.com", "a@b.co", "lea.b+music@mail.example.co.uk", "léa@exämple.fr", "lea@example。com"])("accepts %s", (address) => {
  expect(isCompleteEmail(address)).toBe(true);
});

it.each(["", "lea", "@example.com", "sqd@eazeca", "lea@example.", "lea@.com", "lea@example..com", ".lea@example.com", "lea.@example.com", "l..ea@example.com"])(
  "refuses %s",
  (address) => {
    expect(isCompleteEmail(address)).toBe(false);
  },
);
