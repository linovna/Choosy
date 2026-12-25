import { Stack } from "expo-router";
import { SHEET } from "@/design/sheet";
import { colors } from "@/design/theme";

/** For those who build the app, in development only: what it is made of, and what was tried alone. */
export default function Workshop() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.page }, fullScreenGestureEnabled: true }}>
      <Stack.Screen name="sheet" options={SHEET} />
    </Stack>
  );
}
