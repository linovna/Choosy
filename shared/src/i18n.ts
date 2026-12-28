/**
 * What the app says, in the language of whoever reads it. The English sentence is the key; the French ones are in `fr/`, and
 * docs/french.md says how to write them. What has a number in it is in `format.ts`: `plural`, `tn`, the dates.
 */
import { createElement, Fragment, useSyncExternalStore, type ReactNode } from "react";

/** Each by the name it gives itself. */
export const LANGUAGES = { en: "English", fr: "Français" } as const;
export type Language = keyof typeof LANGUAGES;

/** A sentence, or what is said of one and of several. */
export type French = Record<string, string | readonly [one: string, many: string]>;

let current: Language = "en";
let french: French = {};
const listeners = new Set<() => void>();

export const language = () => current;

/** Each app calls it before it draws anything, then when another language is chosen. `words`: the French ones, once they are there. */
export function speak(next: Language, words?: French) {
  if (words) french = words;
  if (next === current) return;
  current = next;
  listeners.forEach((listener) => listener());
}

export function onLanguage(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** For the root of the app, whose `key` it is: everything is then drawn again, in place. */
export const useLanguage = () => useSyncExternalStore(onLanguage, language, language);

const isOurs = (name: string): name is Language => name in LANGUAGES;

/** The first that the app speaks, among those of the device: ["fr-CA", "en-US"]. */
export const languageAmong = (wanted: readonly string[]): Language => wanted.map((tag) => tag.slice(0, 2).toLowerCase()).find(isOurs) ?? "en";

/** The names between braces in a sentence, then those of its tags. */
export type Slot<Key> = Key extends `${string}{${infer Name}}${infer Rest}` ? Name | Slot<Rest> : never;
export type Tag<Key> = Key extends `${string}</${infer Name}>${infer Rest}` ? Name | Tag<Rest> : never;
export type Texts<Key, Value = string | number> = { [name in Slot<Key>]: Value } & { [name in Tag<Key>]: (words: ReactNode) => ReactNode };
type Plain<Key> = [Tag<Key>] extends [never] ? ([Slot<Key>] extends [never] ? [] : [values: Texts<Key>]) : [never];
/** Not any text: one that is written there, so that its French is known to exist. */
export type Written<Key extends string> = string extends Key ? never : Key;

/** A sentence of a table, made when the module loads: `phrase("Friends")` there, then `t(NAMES[who])` where it shows. */
export type Phrase = string & { readonly isPhrase: true };
export const phrase = <Key extends string>(key: Written<Key>) => key as unknown as Phrase;

/**
 * `t("{name} ranks it", { name })`. A value may be an element, and `<b>…</b>` around words asks how to draw them:
 * `t("You <b>never</b> give a mark", { b: (words) => <strong>{words}</strong> })`. What follows " // " is not shown: it tells
 * apart two uses of the same English words, "Open // a button" and "Open // a group anyone may join".
 */
export function t<Key extends string>(key: Written<Key>, ...values: Plain<Key>): string;
export function t<Key extends string>(key: Written<Key>, values: [Slot<Key> | Tag<Key>] extends [never] ? never : Texts<Key, ReactNode>): ReactNode;
export function t(key: string, values: Values = {}): ReactNode {
  const words = current === "fr" ? french[key] : undefined;
  return typeof words === "string" ? fill(typeset(words), values) : fill(key.split(" // ")[0]!, values);
}

/** For `tn`, which knows how to write the number. */
export function oneOrMany(n: number, one: string, many: string, values: Values): ReactNode {
  const words = current === "fr" ? french[many] : undefined;
  // Nothing and one and a half are singular in French.
  if (typeof words === "object") return fill(typeset(words[Math.abs(n) < 2 ? 0 : 1]), values);
  return fill((n === 1 ? one : many).split(" // ")[0]!, values);
}

export type Values = Record<string, ReactNode | ((words: ReactNode) => ReactNode)>;

const PIECE = /<(\w+)>(.*?)<\/\1>|\{(\w+)\}/g;

function fill(sentence: string, values: Values): ReactNode {
  const pieces: ReactNode[] = [];
  let at = 0;
  for (const { 0: whole, 1: tag, 2: inside = "", 3: slot = "", index } of sentence.matchAll(PIECE)) {
    const words = tag ? fill(inside, values) : (values[slot] as ReactNode);
    const draw = tag ? values[tag] : undefined;
    pieces.push(before(sentence.slice(at, index), words), typeof draw === "function" ? draw(words) : typeof words === "number" ? inFigures(words) : words);
    at = index + whole.length;
  }
  pieces.push(sentence.slice(at));
  return pieces.every((piece) => typeof piece === "string") ? pieces.join("") : createElement(Fragment, null, ...pieces);
}

/** As it is: `exact` and `compact` are for the large ones. */
const inFigures = (n: number) => (current === "fr" ? String(n).replace(".", ",") : String(n));

/** "de Ana" → "d’Ana", "que Ana" → "qu’Ana". Neither before a "y" nor before an "h": "de Yanis", "de Hugo". */
const before = (text: string, next: ReactNode) =>
  current === "fr" && typeof next === "string" && /^[aeiouàâäéèêëîïôöùûüœæ]/i.test(next) ? text.replace(/\b(d|qu|jusqu|lorsqu|puisqu)e $/i, "$1’") : text;

const done = new Map<string, string>();
/** What a keyboard does not give: the narrow spaces that no line breaks, and the real apostrophe. Not in the values: a title stays as it is. */
function typeset(words: string): string {
  let set = done.get(words);
  if (set === undefined) {
    set = words.replaceAll("'", "’").replaceAll("...", "…").replace(/ (?=[:;?!»%])/g, "\u202f").replaceAll("« ", "«\u202f");
    done.set(words, set);
  }
  return set;
}
