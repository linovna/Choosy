import type { ReactNode } from "react";

/** The top of a main page. Low, and the same everywhere: the title and the tabs under it stay in place from one page to another. */
export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 pt-4 pb-2 lg:pt-0">
      {/* As high as a button, whether there is one or not. */}
      <h1 className="mr-auto text-3xl leading-10">{title}</h1>
      {children}
    </div>
  );
}
