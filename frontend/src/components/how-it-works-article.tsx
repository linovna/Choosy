import { createContext, use, type ReactNode } from "react";
import { t } from "@choosy/shared/i18n";

type Contents = readonly (readonly [id: string, title: string])[];

const Sections = createContext<Contents>([]);

/** A long text with its contents: beside it on large screens, above it on small ones. */
export function Article({ title, intro, sections, children }: { title: string; intro: string; sections: Contents; children: ReactNode }) {
  return (
    <Sections value={sections}>
      <div className="xl:grid xl:grid-cols-[minmax(0,42rem)_minmax(0,1fr)] xl:gap-14">
        <title>{t("{page} · Choosy", { page: title })}</title>
        <header className="pb-12 xl:col-start-1">
          <p className="text-lg leading-relaxed text-muted-foreground">{intro}</p>
        </header>
        <nav aria-label={t("On this page")} className="mb-14 self-start text-sm xl:sticky xl:top-8 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:mb-0">
          <ol className="grid gap-x-6 sm:grid-cols-2 xl:grid-cols-1">
            {sections.map(([id, name], i) => (
              <li key={id}>
                <a href={`#${id}`} className="flex gap-3 rounded-lg py-1.5 text-muted-foreground transition-colors hover:text-foreground">
                  <span className="w-5 shrink-0 text-right tabular-nums opacity-60">{i + 1}</span>
                  {name}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="flex min-w-0 flex-col gap-20 xl:col-start-1">{children}</div>
      </div>
    </Sections>
  );
}

export function Section({ id, children }: { id: string; children: ReactNode }) {
  const title = use(Sections).find(([section]) => section === id)?.[1];
  return (
    // The top bar of small screens covers what is right under the edge. Out of sight, a section is not laid out: all the
    // formulas at once would freeze a phone. Its height is then a guess.
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="flex scroll-mt-20 flex-col gap-5 [contain-intrinsic-size:auto_100rem] [content-visibility:auto] lg:scroll-mt-8"
    >
      <h2 id={`${id}-title`} className="text-3xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

export const P = ({ children }: { children: ReactNode }) => <p className="text-[1.0625rem] leading-[1.7] text-foreground/85">{children}</p>;
export const H3 = ({ children }: { children: ReactNode }) => <h3 className="mt-3 text-xl">{children}</h3>;

export function Aside({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="border-l-2 border-foreground/15 pl-5 text-base leading-relaxed text-muted-foreground">
      <p className="mb-1 font-semibold text-foreground">{title}</p>
      {children}
    </aside>
  );
}

export function Table({ caption, head, rows }: { caption?: string; head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-base tabular-nums">
        {caption && <caption className="caption-bottom pt-3 text-left text-sm text-muted-foreground">{caption}</caption>}
        <thead className="text-sm text-muted-foreground">
          <tr>
            {head.map((title, i) => (
              <th key={i} className={i ? "py-2 pl-4 text-right font-medium" : "py-2 font-medium"}>
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} className="border-t">
              {row.map((cell, i) =>
                i ? (
                  <td key={i} className="py-2.5 pl-4 text-right">
                    {cell}
                  </td>
                ) : (
                  <th key={i} scope="row" className="py-2.5 font-semibold">
                    {cell}
                  </th>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function References({ list }: { list: readonly (readonly [who: string, what: string, where: string])[] }) {
  return (
    <ul className="flex flex-col gap-3 text-base leading-relaxed text-muted-foreground">
      {list.map(([who, what, where]) => (
        <li key={what}>
          {who}. <span className="text-foreground">{what}</span>. {where}.
        </li>
      ))}
    </ul>
  );
}
