import type { Playlist } from "@choosy/shared/api";
import kept from "expo-sqlite/kv-store";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { Icon } from "@/design/icon";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { openDeezer } from "@/device/deezer";

/** Kept on this phone. */
const KEY = "deezer-told";
/** The page first settles, then the bubble goes by itself, in ms. */
const TOLD = { after: 900, for: 7000 };

/** Opens the music of the page in Deezer. The first time someone sees it, a bubble says what it does. */
export function DeezerPill({ kind, id }: { kind: Playlist["kind"]; id: number }) {
  const [isTelling, setTelling] = useState(false);
  useEffect(() => {
    if (kept.getItemSync(KEY)) return;
    let going: ReturnType<typeof setTimeout>;
    const coming = setTimeout(() => {
      kept.setItemSync(KEY, "yes");
      setTelling(true);
      going = setTimeout(() => setTelling(false), TOLD.for);
    }, TOLD.after);
    return () => {
      clearTimeout(coming);
      clearTimeout(going);
    };
  }, []);
  return (
    <View style={styles.all}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Listen on Deezer"
        hitSlop={6}
        onPress={() => {
          setTelling(false);
          openDeezer(kind, id);
        }}
        style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
      >
        <Words maxFontSizeMultiplier={1.2} style={styles.words}>
          Deezer
        </Words>
        <Icon name="out" size={17} width={2.2} />
      </Pressable>
      {isTelling && (
        <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)} style={styles.bubble}>
          <Pressable accessibilityRole="button" accessibilityHint="Closes this" onPress={() => setTelling(false)} style={styles.inside}>
            <Words kind="small" style={styles.told}>
              Want to hear the whole {kind}? This opens it on Deezer.
            </Words>
          </Pressable>
          <View style={styles.tip} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { alignSelf: "flex-start", zIndex: 1, marginTop: 8 },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, height: 38, paddingLeft: 16, paddingRight: 12, borderRadius: 19, backgroundColor: colors.line },
  pressed: { opacity: 0.6 },
  words: { fontSize: 15.5, fontWeight: "600" },
  bubble: { position: "absolute", top: 48, left: -34, width: 214 },
  inside: { paddingVertical: 11, paddingHorizontal: 15, borderRadius: 18, backgroundColor: colors.text },
  told: { color: colors.page, fontWeight: "500" },
  tip: { position: "absolute", top: -5, left: 74, width: 13, height: 13, borderRadius: 2, backgroundColor: colors.text, transform: [{ rotate: "45deg" }] },
});
