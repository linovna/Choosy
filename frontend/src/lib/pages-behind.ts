/**
 * What each page of this tab was, by its place in the history: the back arrow can then say where it leads. The title comes from the
 * `<title>` of the page; a page with a picture gives it, and a detail, with `usePageLabel`. Kept for the tab, as the history is.
 */
import { useEffect } from "react";

export interface PageLabel {
  title: string;
  detail?: string | null;
  picture?: string | null;
  /** Which page is at this place: after a reload, another one may be. */
  path?: string;
}

const KEY = "choosy_pages_behind";
/** The router numbers the pages of the tab from the first one it opened. */
const place = (): number | undefined => (window.history.state as { idx?: number } | null)?.idx;

function read(): Record<number, PageLabel> {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Record<number, PageLabel>;
  } catch {
    return {};
  }
}

function keep(change: (label: PageLabel | undefined) => PageLabel | undefined) {
  const at = place();
  if (at === undefined) return;
  const pages = read();
  const label = change(pages[at]);
  if (!label) return;
  pages[at] = label;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(pages));
  } catch {
    // Without storage, the arrow stays bare.
  }
}

/** "Abbey Road · Choosy" is Abbey Road; "Which do you prefer? · Abbey Road" too. */
export function titleOf(documentTitle: string) {
  const parts = documentTitle.split(" · ").filter((part) => part !== "Choosy");
  // The home page is only called Choosy.
  return parts.at(-1) ?? "Home";
}

/** Once, when the app starts: each new title is that of the page now open. */
export function rememberPages() {
  const save = () =>
    keep((label) => {
      const title = titleOf(document.title);
      const path = window.location.pathname;
      // A page that gave its picture keeps it; another page, at the same place after a reload, does not.
      return label?.path === path ? { ...label, title } : { title, path };
    });
  save();
  new MutationObserver(save).observe(document.head, { subtree: true, childList: true, characterData: true });
}

/** For a page that has a picture, the cover of an album for instance. */
export function usePageLabel({ picture, detail }: Omit<PageLabel, "title">) {
  useEffect(() => keep(() => ({ title: titleOf(document.title), picture, detail, path: window.location.pathname })), [picture, detail]);
}

/** The page that the browser would go back to, if the app knows it. */
export function pageBefore(): PageLabel | undefined {
  const at = place();
  return at ? read()[at - 1] : undefined;
}
