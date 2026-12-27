import { FRENCH } from "@choosy/shared/fr/french";
import { languageAmong, speak, type Language } from "@choosy/shared/i18n";
import { Settings } from "react-native";

/**
 * Where iOS keeps the languages of an app: those of the phone, until another one is chosen for Choosy, here or in the settings of the phone.
 * What the system draws in the app follows it from the next opening.
 */
const KEY = "AppleLanguages";
const wanted = () => (Settings.get(KEY) as string[] | undefined) ?? [];

speak(languageAmong(wanted()), FRENCH);

export function chooseLanguage(next: Language) {
  // "fr-CA" stays what it is: only the order changes.
  const [own = next, others] = [wanted().find((tag) => tag.startsWith(next)), wanted().filter((tag) => !tag.startsWith(next))];
  Settings.set({ [KEY]: [own, ...others] });
  speak(next);
}
