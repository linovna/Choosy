import { t } from "@choosy/shared/i18n";

/**
 * What each page of this tab was, by its place in the history: the back arrow can then say where it leads, and a link to the page before
 * go back to it. The title is that of the `<title>` of the page. Kept for the tab, as the history is.
 */

const KEY = "choosy_pages_behind";
interface PageBehind {
  title: string;
  path: string;
}
/** The router numbers the pages of the tab from the first one it opened. */
const place = (): number | undefined => (window.history.state as { idx?: number } | null)?.idx;

function read(): Record<number, PageBehind> {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Record<number, PageBehind>;
  } catch {
    return {};
  }
}

/** "Abbey Road · Choosy" is Abbey Road; "Which do you prefer? · Abbey Road" too. */
export function titleOf(documentTitle: string) {
  const parts = documentTitle.split(" · ").filter((part) => part !== "Choosy");
  // The home page is only called Choosy.
  return parts.at(-1) ?? t("Home");
}

/** Once, when the app starts: each new title is that of the page now open. */
export function rememberPages() {
  const save = () => {
    const at = place();
    if (at === undefined) return;
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ ...read(), [at]: { title: titleOf(document.title), path: window.location.pathname } }));
    } catch {
      // Without storage, the arrow stays bare.
    }
  };
  save();
  new MutationObserver(save).observe(document.head, { subtree: true, childList: true, characterData: true });
}

/** The page that the browser would go back to, if the app knows it. */
export function pageBefore(): PageBehind | undefined {
  const at = place();
  return at ? read()[at - 1] : undefined;
}

/** Whether going back leads to this address, whatever its search and its order have become. */
export const isBefore = (to: string) => pageBefore()?.path === to.split(/[?#]/)[0];
