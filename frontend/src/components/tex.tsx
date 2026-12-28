import katex from "katex";
import "katex/dist/katex.min.css";
import { language, phrase, t as say, type Phrase } from "@choosy/shared/i18n";

/** The words that a formula may have. */
const WORDS: Record<string, Phrase> = {
  Logistic: phrase("Logistic // the name of a law"),
  answer: phrase("answer // in a formula"),
  answers: phrase("answers // in a formula"),
  chance: phrase("chance // in a formula"),
  company: phrase("company // in a formula"),
  draw: phrase("draw // in a formula"),
  draws: phrase("draws // in a formula"),
  duels: phrase("duels // in a formula"),
  error: phrase("error // in a formula"),
  if: phrase("if // in a formula"),
  "kept between 0 and 10": phrase("kept between 0 and 10"),
  likeness: phrase("likeness // in a formula"),
  loser: phrase("loser // in a formula"),
  mean: phrase("mean // in a formula"),
  old: phrase("old // in a formula"),
  others: phrase("others // in a formula"),
  points: phrase("points // in a formula"),
  "points for": phrase("points for // in a formula"),
  popularity: phrase("popularity // in a formula"),
  ranked: phrase("ranked // in a formula"),
  rarity: phrase("rarity // in a formula"),
  weight: phrase("weight // in a formula"),
  winner: phrase("winner // in a formula"),
};

/** The same formula for who reads French: its words, and 0.5 as 0,5, which needs a semicolon in a list of numbers. */
function translated(tex: string) {
  if (language() !== "fr") return tex;
  return tex
    .replace(/(\\(?:text|operatorname)\{ *)([^ }][^}]*?)( *\})/g, (_, before: string, words: string, after: string) => {
      const known = WORDS[words];
      return before + (known ? say(known) : words) + after;
    })
    .replace(/(\d), (?=\d)/g, "$1 ;\\; ")
    .replace(/(\d)\.(?=\d)/g, "$1{,}");
}

/** Maths in a sentence. In JSX, the attribute takes TeX as it is, without doubling the backslashes. */
export function M({ t }: { t: string }) {
  return <span className="whitespace-nowrap text-foreground" dangerouslySetInnerHTML={{ __html: katex.renderToString(translated(t)) }} />;
}

/** Formulas on their own line. What `\qquad` separates goes under each other on a phone; a part still too long scrolls. */
export function Formula({ t }: { t: string }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-9 rounded-2xl bg-card px-3 py-1 text-[0.8125rem] text-foreground sm:text-base">
      {translated(t).split(/,?\s*\\qquad\s*/).map((part) => (
        <div
          key={part}
          className="max-w-full overflow-x-auto overflow-y-hidden px-1 [&_.katex-display]:my-3"
          dangerouslySetInnerHTML={{ __html: katex.renderToString(part, { displayMode: true }) }}
        />
      ))}
    </div>
  );
}
