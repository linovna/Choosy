import { designOf, MOTIF_NAMES, PALETTE_NAMES, PALETTES, pathsOf, pixelsOf, randomDesign, SIDE, writeDesign } from "@/lib/pixel-avatar";

test("a drawing is always the same for the same words", () => {
  const design = { motif: "waves", palette: "sunset", seed: 42 } as const;
  expect(pixelsOf(design)).toEqual(pixelsOf({ ...design }));
  expect(pixelsOf(design)).not.toEqual(pixelsOf({ ...design, seed: 43 }));
  expect(designOf({ user_id: 1, avatar_design: writeDesign(design) })).toEqual(design);
});

test("everyone has a drawing of their own, also when theirs is unknown", () => {
  const own = designOf({ user_id: 7, avatar_design: null });
  expect(designOf({ user_id: 7, avatar_design: null })).toEqual(own);
  for (const avatar_design of ["gone.emerald.1", "waves.gone.1", "toString.constructor.1"]) expect(designOf({ user_id: 7, avatar_design })).toEqual(own);
  const all = new Set(Array.from({ length: 50 }, (_, i) => writeDesign(designOf({ user_id: i + 1, avatar_design: null }))));
  expect(all.size).toBe(50);
});

test("what is written passes the check of the server", () => {
  for (const motif of MOTIF_NAMES) for (const palette of PALETTE_NAMES) expect(`${motif}.${palette}`).toMatch(/^[a-z]{1,20}\.[a-z]{1,20}$/);
  for (let i = 0; i < 200; i++) expect(writeDesign(randomDesign())).toMatch(/^[a-z]+\.[a-z]+\.[0-9]{1,4}$/);
});

test.each(MOTIF_NAMES)("%s uses every colour, whatever the number", (motif) => {
  for (let seed = 0; seed < 60; seed++) {
    const pixels = pixelsOf({ motif, palette: "sunset", seed });
    expect(pixels).toHaveLength(SIDE * SIDE);
    for (const color of PALETTES.sunset.keys()) expect(pixels.filter((p) => p === color).length).toBeGreaterThan(SIDE);
  }
});

test("the paths cover the pixels, once each", () => {
  const design = { motif: "orb", palette: "aurora", seed: 3 } as const;
  const pixels = pixelsOf(design);
  pathsOf(design).forEach(({ d }, i) => {
    const drawn = [...d.matchAll(/h(\d+)v/g)].reduce((sum, [, length]) => sum + Number(length), 0);
    expect(drawn).toBe(pixels.filter((p) => p === i + 1).length);
  });
});
