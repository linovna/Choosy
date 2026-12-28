import { language, speak, t } from "@choosy/shared/i18n";
import { chooseLanguage, firstLanguage, LANGUAGE_KEY } from "@/lib/language";

afterEach(() => {
  localStorage.removeItem(LANGUAGE_KEY);
  speak("en");
});

test("the language of the browser, until another one is chosen here", async () => {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr-FR", "en"]);
  expect(firstLanguage()).toBe("fr");
  await chooseLanguage("en");
  expect([firstLanguage(), document.documentElement.lang]).toEqual(["en", "en"]);
  await chooseLanguage("fr");
  expect([language(), firstLanguage(), document.documentElement.lang, t("Settings")]).toEqual(["fr", "fr", "fr", "Réglages"]);
});
