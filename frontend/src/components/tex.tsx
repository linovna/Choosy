import katex from "katex";
import "katex/dist/katex.min.css";

/** Maths in a sentence. In JSX, the attribute takes TeX as it is, without doubling the backslashes. */
export function M({ t }: { t: string }) {
  return <span className="whitespace-nowrap text-foreground" dangerouslySetInnerHTML={{ __html: katex.renderToString(t) }} />;
}

/** Formulas on their own line. What `\qquad` separates goes under each other on a phone; a part still too long scrolls. */
export function Formula({ t }: { t: string }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-9 rounded-2xl bg-card px-3 py-1 text-[0.8125rem] text-foreground sm:text-base">
      {t.split(/,?\s*\\qquad\s*/).map((part) => (
        <div
          key={part}
          className="max-w-full overflow-x-auto overflow-y-hidden px-1 [&_.katex-display]:my-3"
          dangerouslySetInnerHTML={{ __html: katex.renderToString(part, { displayMode: true }) }}
        />
      ))}
    </div>
  );
}
