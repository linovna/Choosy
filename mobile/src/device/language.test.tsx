import { language, speak, t, useLanguage } from "@choosy/shared/i18n";
import { act, screen, userEvent } from "@testing-library/react-native";
import { router, Stack } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { Settings, Text } from "react-native";
import { chooseLanguage } from "@/device/language";

let kept: string[] | undefined;
beforeEach(() => {
  kept = ["fr-CA", "en-US"];
  jest.spyOn(Settings, "get").mockImplementation(() => kept);
  jest.spyOn(Settings, "set").mockImplementation((next) => void (kept = (next as { AppleLanguages: string[] }).AppleLanguages));
});
afterEach(() => speak("en"));

test("a language that is chosen comes first, as the phone writes it", () => {
  chooseLanguage("en");
  expect(kept).toEqual(["en-US", "fr-CA"]);
  chooseLanguage("fr");
  expect([kept, language()]).toEqual([["fr-CA", "en-US"], "fr"]);
  kept = undefined;
  chooseLanguage("en");
  expect(kept).toEqual(["en"]);
});

test("the screens that are open say the other language, and stay open", async () => {
  function Layout() {
    return <Stack key={useLanguage()} />;
  }
  await renderRouter({ _layout: Layout, index: () => <Text>{t("Home")}</Text>, settings: () => <Text onPress={() => chooseLanguage("fr")}>{t("Settings")}</Text> }, { initialUrl: "/" });
  await act(async () => router.push("/settings"));
  await userEvent.press(screen.getAllByText("Settings").at(-1)!);
  expect(await screen.findByText("Réglages")).toBeOnTheScreen();
  expect(screen).toHavePathname("/settings");
  await act(async () => router.back());
  expect(await screen.findByText("Accueil")).toBeOnTheScreen();
});
