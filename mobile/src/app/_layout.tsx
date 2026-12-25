import "@/device/connect";
import "@/device/reloads";
import "@/device/sign-out";
import "@/widget/keep";
import { useIsSignedIn } from "@choosy/shared/queries";
import { BricolageGrotesque_700Bold } from "@expo-google-fonts/bricolage-grotesque/700Bold";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useFonts } from "expo-font";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Appearance, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Messages } from "@/design/message";
import { SHEET } from "@/design/sheet";
import { colors } from "@/design/theme";
import { Update } from "@/design/update";
import { Notices } from "@/device/notices";
import { persistence, queries } from "@/device/queries";

void SplashScreen.preventAutoHideAsync();
// What the system draws, such as a sheet or a question, is dark too, whatever the phone is set to.
Appearance.setColorScheme("dark");

const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.page, card: colors.page, text: colors.text, primary: colors.purple } };

/** A screen opened from outside, by a link, a notice or the widget, has Home under it: one can always go back. */
export const unstable_settings = { anchor: "index" };

/** The duels come from under the thumb and leave the same way, over the page they were opened from: it shows as one pulls them down. */
const OVER = { presentation: "transparentModal", animation: "slide_from_bottom", contentStyle: { backgroundColor: "transparent" }, gestureEnabled: false } as const;

/** Asked over whatever one was doing, a duel included, which is there again after. */
const CARD = { presentation: "fullScreenModal", animation: "slide_from_bottom" } as const;

export default function Layout() {
  const [isReady, error] = useFonts({ BricolageGrotesque_700Bold });
  const isSignedIn = useIsSignedIn();
  useEffect(() => {
    if (isReady || error) SplashScreen.hide();
  }, [isReady, error]);
  // Without its font, the app still works.
  if (!isReady && !error) return null;
  return (
    <GestureHandlerRootView style={styles.all}>
      <PersistQueryClientProvider client={queries} persistOptions={persistence}>
        <ThemeProvider value={theme}>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.page }, fullScreenGestureEnabled: true }}>
            <Stack.Protected guard={isSignedIn}>
              <Stack.Screen name="index" />
              <Stack.Screen name="duel/[id]" options={OVER} />
              <Stack.Screen name="mix" options={OVER} />
              <Stack.Screen name="ranking/[id]/index" />
              <Stack.Screen name="ranking/[id]/song" options={SHEET} />
              <Stack.Screen name="ranking/[id]/edit" options={SHEET} />
              <Stack.Screen name="ranking/[id]/invite" options={SHEET} />
              <Stack.Screen name="reveal/[token]" options={{ presentation: "fullScreenModal", animation: "fade" }} />
              <Stack.Screen name="answers/[token]" />
              <Stack.Screen name="album/[id]" />
              <Stack.Screen name="deezer" />
              <Stack.Screen name="friends" />
              <Stack.Screen name="find" options={CARD} />
              {/* A finger moves the map: only the edge of the screen goes back. */}
              <Stack.Screen name="map" options={{ fullScreenGestureEnabled: false }} />
              <Stack.Screen name="person/[code]/index" />
              <Stack.Screen name="person/[code]/records" />
              <Stack.Screen name="person/[code]/skins" />
              <Stack.Screen name="person/[code]/report" options={SHEET} />
              <Stack.Screen name="final" options={OVER} />
              <Stack.Screen name="story" options={CARD} />
              <Stack.Screen name="records" />
              <Stack.Screen name="skins" />
              <Stack.Screen name="how-it-works" />
              <Stack.Screen name="settings/index" />
              <Stack.Screen name="settings/picture" options={SHEET} />
              <Stack.Screen name="settings/account" options={SHEET} />
              <Stack.Screen name="settings/password" options={SHEET} />
              <Stack.Screen name="settings/network" options={SHEET} />
              <Stack.Screen name="settings/delete" options={SHEET} />
              <Stack.Screen name="record/[id]" options={{ presentation: "fullScreenModal", animation: "fade" }} />
            </Stack.Protected>
            <Stack.Protected guard={!isSignedIn}>
              <Stack.Screen name="first" options={{ animation: "fade" }} />
            </Stack.Protected>
            {/* On both sides: one becomes someone while they are open. */}
            <Stack.Screen name="by-heart" />
            <Stack.Screen name="i/[token]" options={{ animation: "fade" }} />
            <Stack.Screen name="shared" options={{ animation: "fade" }} />
            <Stack.Screen name="sign-in" options={CARD} />
            <Stack.Screen name="account" options={CARD} />
            <Stack.Protected guard={__DEV__}>
              <Stack.Screen name="workshop" />
            </Stack.Protected>
          </Stack>
          <Notices />
          <Messages />
          <Update />
        </ThemeProvider>
      </PersistQueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ all: { flex: 1, backgroundColor: colors.page } });
