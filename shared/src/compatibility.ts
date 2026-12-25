/** From which percentage, what a score feels like. Half is two tastes without any link, so little separates it from the words around it. */
const FEELINGS: [from: number, words: string][] = [
  [90, "Wanna get married?"],
  [85, "Soulmates"],
  [78, "Sharing headphones?"],
  [72, "On the same wavelength"],
  [65, "Road trip approved"],
  [58, "More alike than not"],
  [50, "It could go either way"],
  [42, "To each their own"],
  [30, "Keep your headphones on"],
];

/** The same words on the site and in the app. They follow the percentage as it is shown, rounded. */
export function verdict(score: number): string {
  const shown = Math.round(score * 100);
  return FEELINGS.find(([from]) => shown >= from)?.[1] ?? "Opposites attract";
}

/** The score, as what it predicts. */
export function prediction(score: number): string {
  return `In 10 duels, you would pick the same song about ${Math.round(score * 10)} ${Math.round(score * 10) === 1 ? "time" : "times"}.`;
}
