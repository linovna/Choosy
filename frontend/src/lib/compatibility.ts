/** What a score feels like. Half is two tastes without any link, so little separates it from the words around it. */
export function verdict(score: number): string {
  if (score >= 0.85) return "Soulmates";
  if (score >= 0.72) return "On the same wavelength";
  if (score >= 0.58) return "More alike than not";
  if (score >= 0.42) return "To each their own";
  return "Opposites attract";
}

/** The score, as what it predicts. */
export function prediction(score: number): string {
  return `In 10 duels, you would pick the same song about ${Math.round(score * 10)} ${Math.round(score * 10) === 1 ? "time" : "times"}.`;
}
