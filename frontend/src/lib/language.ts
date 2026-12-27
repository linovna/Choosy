import { languageAmong, speak, type Language } from "@choosy/shared/i18n";
import { orReload } from "@/lib/load-app";

/** `prerender.ts` reads it too, to show the landing page in the same language before this code is there. */
export const LANGUAGE_KEY = "choosy_language";

/** The one chosen here, or that of the browser. */
export function firstLanguage(): Language {
  const chosen = localStorage.getItem(LANGUAGE_KEY);
  return languageAmong(chosen ? [chosen] : navigator.languages);
}

/** The French is a file of its own: who reads in English does not wait for it. */
export async function speakHere(next: Language) {
  speak(next, next === "fr" ? (await orReload(import("@choosy/shared/fr/french"))).FRENCH : undefined);
  document.documentElement.lang = next;
}

export async function chooseLanguage(next: Language) {
  await speakHere(next);
  localStorage.setItem(LANGUAGE_KEY, next);
}

