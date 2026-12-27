import { t } from "@choosy/shared/i18n";

/**
 * What each page of this tab was, by its place in the history: the back arrow can then say where it leads. The title is that of the
 * `<title>` of the page. Kept for the tab, as the history is.
 */

const KEY = "choosy_pages_behind";
/** The router numbers the pages of the tab from the first one it opened. */
const place = (): number | undefined => (window.history.state as { idx?: number } | null)?.idx;

function read(): Record<number, string> {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Record<number, string>;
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
      sessionStorage.setItem(KEY, JSON.stringify({ ...read(), [at]: titleOf(document.title) }));
    } catch {
      // Without storage, the arrow stays bare.
    }
  };
  save();
  new MutationObserver(save).observe(document.head, { subtree: true, childList: true, characterData: true });
}

/** The title of the page that the browser would go back to, if the app knows it. */
export function pageBefore(): string | undefined {
  const at = place();
  return at ? read()[at - 1] : undefined;
}
