import { sources } from "../scripts/texts";
import { AREAS, FRENCH } from "./fr/french";

const all = sources();
const where = (path: string, { line, text }: { line: number; text: string }) => `${path}:${line}  ${text}`;
/** The braces and the tags of a sentence, but the number: "one friend" may do without it. */
const holes = (sentence: string) => [...sentence.matchAll(/\{(?!n\})\w+\}|<\/?\w+>/g)].map(String).sort().join(" ");

test("what is shown goes through `t`", () => {
  expect(all.flatMap(({ path, plain }) => plain.map((text) => where(path, text)))).toEqual([]);
});

test("nothing is said in a way that hides it from the French", () => {
  expect(all.flatMap(({ path, wrong }) => wrong.map((text) => where(path, text)))).toEqual([]);
});

test("every sentence has its French, in one form or in two", () => {
  const missing = all.flatMap(({ path, keys }) =>
    keys.filter(({ text, isCounted }) => (typeof FRENCH[text] === "object") !== isCounted || FRENCH[text] === undefined).map((text) => where(path, text)),
  );
  expect(missing).toEqual([]);
});

test("no French is left behind by what is no longer said", () => {
  const used = new Set(all.flatMap(({ keys }) => keys.map(({ text }) => text)));
  expect(Object.keys(FRENCH).filter((key) => !used.has(key))).toEqual([]);
});

test("a sentence is translated in one place", () => {
  const seen = Object.values(AREAS).flatMap((area) => Object.keys(area));
  expect(seen.filter((key, i) => seen.indexOf(key) !== i)).toEqual([]);
});

test("the French has the same values as the English", () => {
  const wrong = Object.entries(FRENCH).flatMap(([key, words]) => [words].flat().filter((sentence) => holes(sentence) !== holes(key)));
  expect(wrong).toEqual([]);
});
