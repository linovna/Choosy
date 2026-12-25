/**
 * Draws the icons of the app from the one of the brand: `node mobile/scripts/icons.mjs`, which needs `rsvg-convert` (librsvg).
 * The iPhone takes the one that goes with the look chosen for its home screen: light, dark, or a single tint, which it lays itself over greys.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = `${import.meta.dirname}/../../`;
const light = readFileSync(`${root}docs/brand/choosy-app-icon.svg`, "utf8");

/** The drawing with other colours. Each one has to be there, or the brand has changed and so must this. */
const recoloured = (colours) =>
  Object.entries(colours).reduce((svg, [from, to]) => {
    if (!svg.includes(from)) throw new Error(`${from} is no longer in the icon of the brand`);
    return svg.replaceAll(from, to);
  }, light);

const icons = {
  icon: light,
  // The eyes keep their colours, on the ground of the app.
  "icon-dark": recoloured({ "#fdfcfe": "#0f0d13" }),
  // The tint follows how light each grey is: the eyes stand out, and the pupils stay dark in them.
  "icon-tinted": recoloured({ "#fdfcfe": "#1c1c1c", "#a238ff": "#d4d4d4", "#8a24e6": "#a6a6a6", "#7415cc": "#868686", "#0f0d13": "#0c0c0c" }),
};

for (const [name, svg] of Object.entries(icons)) {
  execFileSync("rsvg-convert", ["--width=1024", "--height=1024", `--output=${root}mobile/assets/${name}.png`], { input: svg });
}
