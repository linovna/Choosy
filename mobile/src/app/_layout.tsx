import "@/device/language";
import "@/device/connect";
import "@/device/outbox";
import "@/device/reloads";
import "@/device/sign-out";
import "@/widget/keep";
import { useLanguage } from "@choosy/shared/i18n";
import { useIsSignedIn } from "@choosy/shared/queries";
import { BricolageGrotesque_700Bold } from "@expo-google-fonts/bricolage-grotesque/700Bold";
import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { useNavigationState } from "expo-router/react-navigation";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, type ComponentProps, type ReactElement } from "react";
import { Appearance, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import { Broken } from "@/design/broken";
import { Messages } from "@/design/message";
import { SHEET } from "@/design/sheet";
import { colors, IS_FONT_BUILT_IN } from "@/design/theme";
import { Undoing } from "@/design/undone";
import { Update } from "@/design/update";
import { Notices } from "@/device/notices";
import { queries } from "@/device/queries";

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

const MODALS = ["duel/[id]", "mix", "final", "find", "story", "reveal/[token]", "record/[id]"];

/** Opened from one of those, such as a ranking from its duel, a screen is a card that is pulled down: the top of the phone is not its own. */
function Card({ route, options, children }: { route: { key: string }; options: { presentation?: string }; children: ReactElement }) {
  const insets = useSafeAreaInsets();
  const isCard = useNavigationState(({ routes }) => {
    const at = routes.findIndex(({ key }) => key === route.key);
    return options.presentation === undefined && routes.slice(0, at < 0 ? undefined : at).some(({ name }) => MODALS.includes(name));
  });
  return isCard ? <SafeAreaInsetsContext.Provider value={{ ...insets, top: 16 }}>{children}</SafeAreaInsetsContext.Provider> : children;
}

/** The picture of the opening goes once the first screen is drawn, never before: nothing empty shows in between. */
function Arrived() {
  useEffect(() => SplashScreen.hide(), []);
  return null;
}
const Arriving = ({ children, ...screen }: ComponentProps<typeof Card>) => (
  <>
    <Card {...screen}>{children}</Card>
    <Arrived />
  </>
);

export { Broken as ErrorBoundary };

export default function Layout() {
  const [isReady, error] = useFonts(IS_FONT_BUILT_IN ? {} : { BricolageGrotesque_700Bold });
  const isSignedIn = useIsSignedIn();
  const language = useLanguage();
  // Without its font, the app still works.
  if (!isReady && !error) return null;
  return (
    <GestureHandlerRootView style={styles.all}>
      <QueryClientProvider client={queries}>
        {/* In another language, every screen is drawn again, and the same ones are open. */}
        <ThemeProvider key={language} value={theme}>
          <StatusBar style="light" />
          <Stack screenLayout={(screen) => <Arriving {...screen} />} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.page }, fullScreenGestureEnabled: true }}>
            <Stack.Protected guard={isSignedIn}>
              <Stack.Screen name="index" />
              <Stack.Screen name="duel/[id]" options={OVER} />
              <Stack.Screen name="mix" options={OVER} />
              <Stack.Screen name="ranking/[id]/index" />
              <Stack.Screen name="ranking/whose" options={SHEET} />
              <Stack.Screen name="ranking/[id]/song" options={SHEET} />
              <Stack.Screen name="ranking/[id]/edit" options={SHEET} />
              <Stack.Screen name="ranking/[id]/invite" options={SHEET} />
              <Stack.Screen name="ranking/[id]/export" options={SHEET} />
              <Stack.Screen name="reveal/[token]" options={{ presentation: "fullScreenModal", animation: "fade" }} />
              <Stack.Screen name="answers/[token]" />
              <Stack.Screen name="album/[id]/index" />
              <Stack.Screen name="artist" />
              <Stack.Screen name="groups" />
              <Stack.Screen name="group/new" options={SHEET} />
              <Stack.Screen name="group/[code]/index" />
              <Stack.Screen name="group/[code]/edit" options={SHEET} />
              <Stack.Screen name="group/[code]/invite" options={SHEET} />
              <Stack.Screen name="group/[code]/propose" options={SHEET} />
              <Stack.Screen name="group/[code]/rankings" />
              <Stack.Screen name="group-invites" />
              <Stack.Screen name="group/[code]/[kind]/[id]" />
              <Stack.Screen name="deezer" />
              <Stack.Screen name="friends" />
              <Stack.Screen name="requests" />
              <Stack.Screen name="asks" />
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
              <Stack.Screen name="daily" />
              <Stack.Screen name="settings/index" />
              <Stack.Screen name="settings/notifications" />
              <Stack.Screen name="settings/picture" options={SHEET} />
              <Stack.Screen name="settings/account" />
              <Stack.Screen name="settings/name" options={SHEET} />
              <Stack.Screen name="settings/email" options={SHEET} />
              <Stack.Screen name="settings/password" options={SHEET} />
              <Stack.Screen name="settings/network" options={SHEET} />
              <Stack.Screen name="settings/feedback" options={SHEET} />
              <Stack.Screen name="settings/delete" options={SHEET} />
              {/* For those who run Choosy: `AdminPage` sends the others home, and the server answers nobody else. */}
              <Stack.Screen name="admin/index" />
              {/* A finger goes along the days: only the edge of the screen goes back. */}
              <Stack.Screen name="admin/figure/[name]" options={{ fullScreenGestureEnabled: false }} />
              <Stack.Screen name="admin/growth" />
              <Stack.Screen name="admin/music" />
              <Stack.Screen name="admin/visits" />
              <Stack.Screen name="admin/system" />
              <Stack.Screen name="admin/reports" />
              <Stack.Screen name="admin/feedback" />
              <Stack.Screen name="admin/featured/[kind]" />
              <Stack.Screen name="admin/replace" options={CARD} />
              <Stack.Screen name="record/[id]" options={{ presentation: "fullScreenModal", animation: "fade" }} />
            </Stack.Protected>
            <Stack.Protected guard={!isSignedIn}>
              <Stack.Screen name="first" options={{ animation: "fade" }} />
            </Stack.Protected>
            {/* On both sides: one becomes someone while they are open. */}
            <Stack.Screen name="your-music" />
            {/* A finger goes to the side there, to choose. */}
            <Stack.Screen name="practice" options={{ animation: "fade", gestureEnabled: false }} />
            <Stack.Screen name="by-heart" />
            <Stack.Screen name="i/[token]" options={{ animation: "fade" }} />
            <Stack.Screen name="g/[code]" options={{ animation: "fade" }} />
            <Stack.Screen name="shared" options={{ animation: "fade" }} />
            <Stack.Screen name="sign-in" options={CARD} />
            <Stack.Screen name="account" options={CARD} />
            <Stack.Protected guard={__DEV__}>
              <Stack.Screen name="workshop" />
            </Stack.Protected>
          </Stack>
          <Notices />
          <Messages />
          <Undoing />
          <Update />
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ all: { flex: 1, backgroundColor: colors.page } });
