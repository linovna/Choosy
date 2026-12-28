import { PALETTES } from "@choosy/shared/pixel-avatar";
import { apart, between, brightnessOf, LEAST, lightsOf } from "@/people/lights";

const COLOURS = [...Object.values(PALETTES).map((palette) => between(palette[0], palette.at(-1)!)), "rgb(255, 255, 255)", "rgb(0, 0, 0)", "rgb(128, 128, 128)", "rgb(255, 240, 60)"];

test("one friend, or friends of the same colour, still make a gradient, close to theirs", () => {
  for (const colour of COLOURS)
    for (const people of [[colour], [colour, colour], [colour, colour, colour, colour]]) {
      const [ground, ...lights] = lightsOf(people);
      expect(Math.max(...lights.map((light) => apart(ground!, light)))).toBeGreaterThanOrEqual(LEAST * 0.85);
    }
  const [ground, light] = lightsOf(["rgb(0, 168, 106)"]);
  for (const colour of [ground!, light!]) {
    const [red, green, blue] = colour.match(/\d+/g)!.map(Number);
    expect(green).toBeGreaterThan(Math.max(red!, blue!));
  }
});

test("friends who look different keep their own colours", () => {
  expect(lightsOf(["rgb(138, 18, 38)", "rgb(11, 47, 156)"])).toEqual(["rgb(138, 18, 38)", "rgb(11, 47, 156)"]);
});

test("nothing is too bright for the white sign", () => {
  for (const one of COLOURS) for (const other of COLOURS) for (const colour of lightsOf([one, other])) expect(brightnessOf(colour)).toBeLessThan(140);
});
