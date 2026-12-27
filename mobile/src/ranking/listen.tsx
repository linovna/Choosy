import type { Playlist } from "@choosy/shared/api";
import kept from "expo-sqlite/kv-store";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import type { GlassButton } from "@/design/glass";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { openDeezer } from "@/device/deezer";

/** Kept on this phone. */
const KEY = "listen-told";
/** The page first settles, then the bubble goes by itself, in ms. */
const TOLD = { after: 900, for: 7000 };

/** The button that opens the music of the page where one listens to it. The first time someone sees it, a bubble says what it does. */
export function useListen(kind: Playlist["kind"], id: number) {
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
  const close = () => setTelling(false);
  const button: GlassButton = {
    icon: "headphones",
    label: "Listen on Deezer",
    onPress: () => {
      close();
      openDeezer(kind, id);
    },
  };
  return { button, told: isTelling ? `Want to hear the whole ${kind}? This opens it on Deezer.` : null, close };
}

/** Under a button at the top of a screen. `right`: from the edge to the middle of the button. */
export function Bubble({ words, top, right, onClose }: { words: string; top: number; right: number; onClose: () => void }) {
  return (
    <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)} style={[styles.bubble, { top }]}>
      <Pressable accessibilityRole="button" accessibilityHint="Closes this" onPress={onClose} style={styles.inside}>
        <Words kind="small" style={styles.told}>
          {words}
        </Words>
      </Pressable>
      <View style={[styles.tip, { right: right - EDGE - TIP / 2 }]} />
    </Animated.View>
  );
}

const EDGE = 12;
const TIP = 13;

const styles = StyleSheet.create({
  bubble: { position: "absolute", right: EDGE, width: 214 },
  inside: { paddingVertical: 11, paddingHorizontal: 15, borderRadius: 18, backgroundColor: colors.text },
  told: { color: colors.page, fontWeight: "500" },
  tip: { position: "absolute", top: -5, width: TIP, height: TIP, borderRadius: 2, backgroundColor: colors.text, transform: [{ rotate: "45deg" }] },
});
