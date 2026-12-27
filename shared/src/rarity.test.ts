import { expect, test } from "vitest";
import { rarityInMyWords, rarityVerdict } from "./rarity";

test("the words go from what everyone loves to a taste of one's own", () => {
  expect(rarityVerdict(0)).toBe("You love what everyone loves");
  expect(rarityVerdict(0.2)).toBe("Lots of people love what you love");
  expect(rarityVerdict(0.5)).toBe("A bit like everyone, a bit like no one");
  expect(rarityVerdict(0.79)).toBe("Your taste stands out from the crowd");
  expect(rarityVerdict(1)).toBe("One of a kind: few people share your taste");
  expect(rarityInMyWords(1)).toBe("One of a kind: few people share my taste");
});
