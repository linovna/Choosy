import { api } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { Pressable, StyleSheet } from "react-native";
import { Words } from "@/design/words";
import { lessons } from "@/duel/lessons";
import { Intro } from "@/first/intro";

/** The very first screen: a few words on what the app is, then a few duels to practise, then where one's music comes from. */
export default function First() {
  const router = useRouter();
  // What comes after asks the server.
  useEffect(() => api.wake(), []);
  return (
    <Intro onDone={() => router.push(lessons.isToPractise() ? "/practice" : "/your-music")}>
      <Pressable accessibilityRole="button" onPress={() => router.push("/sign-in")} style={({ pressed }) => [styles.known, pressed && styles.pressed]}>
        <Words quiet>{t("Already on Choosy? <b>Sign in</b>", { b: (words) => <Words kind="strong">{words}</Words> })}</Words>
      </Pressable>
    </Intro>
  );
}

const styles = StyleSheet.create({
  known: { alignSelf: "center", minHeight: 48, paddingHorizontal: 20, justifyContent: "center" },
  pressed: { opacity: 0.6 },
});
