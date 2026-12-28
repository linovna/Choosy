import type { Person } from "@choosy/shared/api";
import { designOf, PALETTES } from "@choosy/shared/pixel-avatar";

type Someone = Pick<Person, "user_id" | "avatar_design">;

/** How bright a colour may be under white words or a white sign, out of 255. */
const MOST = 135;
/** Of a sign: its ground, and the lights on it. */
const SHOWN = 4;

const partsOf = (colour: string) => [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));

const brightnessOf = ([red, green, blue]: number[]) => 0.3 * red! + 0.59 * green! + 0.11 * blue!;
/** Of the white that a pale colour holds, what is taken out: only darkened, it would turn grey. */
const PALE = 0.6;

/** The same colour, dark enough for white to stand out from it. */
function under(colour: string): string {
  const parts = partsOf(colour);
  if (brightnessOf(parts) <= MOST) return colour;
  const pure = parts.map((value) => value - PALE * Math.min(...parts));
  const kept = MOST / brightnessOf(pure);
  return `#${pure.map((value) => Math.min(255, Math.round(value * kept)).toString(16).padStart(2, "0")).join("")}`;
}

/** The two or three colours that someone is drawn with, from the darkest, to put white on them. */
export const coloursOf = (person: Someone): string[] => PALETTES[designOf(person).palette].map(under);

/** The colours of several people, for one sign: the vivid one of each, then the others while there is room. One person has theirs. */
export function coloursOfAll(people: Someone[]): string[] {
  const all = people.map(coloursOf);
  const inTurn = [1, 0, 2].flatMap((at) => all.flatMap((colours) => colours[at] ?? []));
  return [...new Set(inTurn)].slice(0, SHOWN);
}
