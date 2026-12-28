import { PALETTE_NAMES, type Palette } from "@choosy/shared/pixel-avatar";
import { coloursOf, coloursOfAll } from "@/people/colours";

const drawn = (palette: Palette, user_id = 1) => ({ user_id, avatar_design: `waves.${palette}.${user_id}` });
const partsOf = (colour: string) => [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16)) as [number, number, number];

test("someone has the colours of their drawing, never too bright for white words", () => {
  expect(coloursOf(drawn("ocean"))[0]).toBe("#0b2f9c");
  expect(coloursOf(drawn("sunset"))).toHaveLength(3);
  for (const palette of PALETTE_NAMES)
    for (const [red, green, blue] of coloursOf(drawn(palette)).map(partsOf)) expect(0.3 * red + 0.59 * green + 0.11 * blue).toBeLessThan(137);
});

test("one friend, or friends with the same colours, still make a gradient", () => {
  for (const palette of PALETTE_NAMES) {
    const [ground, light] = coloursOfAll([drawn(palette), drawn(palette, 2)]).map(partsOf);
    expect(Math.hypot(...ground!.map((value, i) => value - light![i]!))).toBeGreaterThan(60);
  }
});

test("each of four friends gives a colour", () => {
  const four = (["ember", "ocean", "lime", "candy"] as const).map((palette, i) => drawn(palette, i));
  expect(coloursOfAll(four)).toEqual(four.map((person) => coloursOf(person)[1]));
});
