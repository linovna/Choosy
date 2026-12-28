import { createElement, isValidElement, type ReactElement } from "react";
import { compact, decimal, exact, formatDay, formatDaysAgo, formatMonth, formatShortDay, namesOf, nth, percent, plural, tn } from "./format";
import { language, languageAmong, onLanguage, phrase, speak, t } from "./i18n";

const FRENCH = {
  "{name} ranks it": "{name} le classe",
  "The ranking of {name}": "Le classement de {name}",
  "What {name} likes": "Ce que {name} aime : l'essentiel !",
  "Open // a button": "Ouvrir",
  "Open // a group": "Ouvert",
  "You <b>never</b> give a mark": "Tu ne donnes <b>jamais</b> de note",
  "The record of <b>{name}</b>": "Le disque de <b>{name}</b>",
  "{n} duels": ["{n} duel", "{n} duels"],
  "{n} people ranked {title}": ["{n} personne a classé {title}", "{n} personnes ont classé {title}"],
  "{first} and {n} others": ["{first} et {n} autre", "{first} et {n} autres"],
  "{first} and {second}": "{first} et {second}",
  "{n} days ago": "il y a {n} jours",
} as const;

afterEach(() => speak("en"));

/** The words that an element holds. */
const wordsIn = (node: unknown): string =>
  Array.isArray(node) ? node.map(wordsIn).join("") : isValidElement(node) ? wordsIn((node as ReactElement<{ children?: unknown }>).props.children) : String(node ?? "");

test("English is what the code says", () => {
  expect(t("{name} ranks it", { name: "Ana" })).toBe("Ana ranks it");
  expect(t("Open // a button")).toBe("Open");
  expect(tn(1, "{n} person ranked {title}", "{n} people ranked {title}", { title: "Blue" })).toBe("1 person ranked Blue");
  expect(tn(1200, "{n} person ranked {title}", "{n} people ranked {title}", { title: "Blue" })).toBe("1.2K people ranked Blue");
  expect(tn(1200, "{n} duel", "{n} duels", {}, exact)).toBe("1,200 duels");
});

test("French has its spaces, its apostrophes and its plural", () => {
  speak("fr", FRENCH);
  expect(t("{name} ranks it", { name: "Ana" })).toBe("Ana le classe");
  expect(t("What {name} likes", { name: "Zoé" })).toBe("Ce que Zoé aime\u202f: l’essentiel\u202f!");
  expect([t("Open // a button"), t("Open // a group")]).toEqual(["Ouvrir", "Ouvert"]);
  expect([0, 1, 2, 1200].map((n) => plural(n, "duel"))).toEqual(["0 duel", "1 duel", "2 duels", "1,2\u202fk duels"]);
  expect(tn(1, "{n} person ranked {title}", "{n} people ranked {title}", { title: "Blue" })).toBe("1 personne a classé Blue");
  expect(namesOf(["Ana", "Ben", "Cy"])).toBe("Ana et 2 autres");
});

test("what is not translated yet stays in English", () => {
  speak("fr", FRENCH);
  expect(t("Not there")).toBe("Not there");
  expect(plural(3, "song")).toBe("3 songs");
});

test("a vowel is waited for, and a title is not touched", () => {
  speak("fr", FRENCH);
  const of = (name: string) => t("The ranking of {name}", { name });
  expect(["Ana", "Élise", "Ben", "Hugo", "Yanis", "L'été !"].map(of)).toEqual(["d’Ana", "d’Élise", "de Ben", "de Hugo", "de Yanis", "de L'été !"].map((name) => `Le classement ${name}`));
  expect(t("What {name} likes", { name: "Inès" })).toMatch(/^Ce qu’Inès aime/);
});

test("words may be drawn", () => {
  const b = (words: unknown) => createElement("b", null, words as string);
  const said = () => t("You <b>never</b> give a mark", { b });
  expect(isValidElement(said())).toBe(true);
  expect(wordsIn(said())).toBe("You never give a mark");
  speak("fr", FRENCH);
  expect(wordsIn(said())).toBe("Tu ne donnes jamais de note");
  expect(wordsIn(t("The record of <b>{name}</b>", { b, name: "Ana" }))).toBe("Le disque d’Ana");
  expect(wordsIn(t("{name} ranks it", { name: b("Ana") }))).toBe("Ana le classe");
});

test("numbers and dates", () => {
  const plain = (text: string) => text.replace(/\s/g, " ");
  expect([percent(0.456), exact(1234), decimal(8.5), nth(3)]).toEqual(["45%", "1,234", "8.5", "3rd"]);
  expect([formatMonth("2026-12-16"), formatDay("2026-12-01T12:00"), formatShortDay("2026-12-16")]).toEqual(["December 2026", "Dec 1, 2026", "Dec 16"]);
  speak("fr", FRENCH);
  expect([percent(0.456), exact(1234), decimal(8.5), nth(1), nth(3)].map(plain)).toEqual(["45 %", "1 234", "8,5", "1er", "3e"]);
  expect([formatMonth("2026-12-16"), formatDay("2026-12-01T12:00"), formatShortDay("2026-12-16")]).toEqual(["décembre 2026", "1er déc. 2026", "16 déc."]);
  expect(formatDaysAgo(new Date(2026, 11, 12), new Date(2026, 11, 15))).toBe("il y a 3 jours");
  const written = new Intl.NumberFormat("fr", { notation: "compact", maximumFractionDigits: 1, maximumSignificantDigits: 3, roundingPriority: "lessPrecision" });
  for (let n = 1; n < 1e12; n = Math.ceil(n * 1.1)) expect(plain(compact(n))).toBe(plain(written.format(n)));
});

test("the first language of the device that the app speaks", () => {
  expect([["fr-FR"], ["de-DE", "fr-CH", "en-US"], ["en-GB", "fr-FR"], ["ja-JP"], []].map(languageAmong)).toEqual(["fr", "fr", "en", "en", "en"]);
});

test("whoever draws is told once, when it changes", () => {
  const told = vi.fn();
  const stop = onLanguage(told);
  speak("en");
  expect(told).not.toHaveBeenCalled();
  speak("fr");
  expect([told.mock.calls.length, language()]).toEqual([1, "fr"]);
  stop();
});

test("the types refuse a sentence that is not written there, and a value that is missing or unknown", () => {
  const any: string = "Friends";
  const NAMES = { friends: phrase("Friends") };
  expect(t(NAMES.friends)).toBe("Friends");
  // Never called: only the types are looked at.
  void (() => {
    // @ts-expect-error any text
    t(any);
    // @ts-expect-error a value is missing
    t("{name} ranks it");
    // @ts-expect-error not this one
    t("{name} ranks it", { nom: "Ana" });
    // @ts-expect-error nothing to fill
    t("Friends", { name: "Ana" });
    // @ts-expect-error how to draw it
    t("You <b>never</b> give a mark");
    // @ts-expect-error a value is missing
    tn(2, "{n} person ranked {title}", "{n} people ranked {title}");
    // @ts-expect-error any text
    tn(2, any, any);
    const text: string = t("{name} ranks it", { name: "Ana" });
    // @ts-expect-error an element is not a text
    const drawn: string = t("{name} ranks it", { name: createElement("b") });
    return [text, drawn];
  });
});
