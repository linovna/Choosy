import { tn } from "./format";
import { phrase, t, type Phrase } from "./i18n";

/** From which percentage, what a score feels like. Half is two tastes without any link, so little separates it from the words around it. */
const FEELINGS: [from: number, words: Phrase][] = [
  [90, phrase("Wanna get married?")],
  [85, phrase("Soulmates")],
  [78, phrase("Sharing headphones?")],
  [72, phrase("On the same wavelength")],
  [65, phrase("Road trip approved")],
  [58, phrase("More alike than not")],
  [50, phrase("It could go either way")],
  [42, phrase("To each their own")],
  [30, phrase("Keep your headphones on")],
];

/** The same words on the site and in the app. They follow the percentage as it is shown, rounded. */
export function verdict(score: number): string {
  const shown = Math.round(score * 100);
  return t(FEELINGS.find(([from]) => shown >= from)?.[1] ?? phrase("Opposites attract"));
}

/** The score, as what it predicts. */
export function prediction(score: number): string {
  return tn(Math.round(score * 10), "In 10 duels, you would pick the same song about {n} time.", "In 10 duels, you would pick the same song about {n} times.");
}
