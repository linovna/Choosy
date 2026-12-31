import { t } from "@choosy/shared/i18n";
import kept from "expo-sqlite/kv-store";
import { createContext, useContext, useEffect, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

type Name = "listen" | "people" | "ring";
/** Those that open by themselves, once: kept on this phone. */
const KEYS: Partial<Record<Name, string>> = { listen: "listen-told", people: "people-told" };
/** The page first settles, then the bubble goes by itself, in ms. */
const TOLD = { after: 900, for: 7000 };

interface Bubbles {
  told: Name | null;
  tell: Dispatch<SetStateAction<Name | null>>;
}
const OneBubble = createContext<Bubbles>({ told: null, tell: () => undefined });

/** One bubble at a time on a page. */
export function WithBubbles({ children }: { children: ReactNode }) {
  const [told, tell] = useState<Name | null>(null);
  useEffect(() => {
    if (!told) return;
    const going = setTimeout(() => tell(null), TOLD.for);
    return () => clearTimeout(going);
  }, [told]);
  return <OneBubble value={useMemo(() => ({ told, tell }), [told])}>{children}</OneBubble>;
}

/** A bubble of the page. The first time that what it explains is there, it opens by itself, once: that of Deezer first, that of the people on a later page. That of the ring waits for a touch. */
export function useBubble(name: Name, isThere = true) {
  const { told, tell } = useContext(OneBubble);
  const isOpen = told === name;
  useEffect(() => {
    const key = KEYS[name];
    if (!isThere || !key || kept.getItemSync(key) || (name === "people" && !kept.getItemSync(KEYS.listen!))) return;
    const coming = setTimeout(() => tell((now) => now ?? name), TOLD.after);
    return () => clearTimeout(coming);
  }, [name, isThere, tell]);
  useEffect(() => {
    const key = KEYS[name];
    if (isOpen && key) kept.setItemSync(key, "yes");
  }, [isOpen, name]);
  return { isOpen, toggle: () => tell(isOpen ? null : name), close: () => tell((now) => (now === name ? null : now)) };
}

/** Under what it explains. `tip`: where it points, from the same side as its place. */
export function Bubble({ words, place, tip, onClose }: { words: string; place: StyleProp<ViewStyle>; tip: { left: number } | { right: number }; onClose: () => void }) {
  return (
    <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)} style={[styles.bubble, place]}>
      <Pressable accessibilityRole="button" accessibilityHint={t("Closes this")} onPress={onClose} style={styles.inside}>
        <Words kind="small" style={styles.told}>
          {words}
        </Words>
      </Pressable>
      <View style={[styles.tip, tip]} />
    </Animated.View>
  );
}

/** The width of its tip. */
export const TIP = 13;

const styles = StyleSheet.create({
  bubble: { position: "absolute" },
  inside: { alignSelf: "flex-start", paddingVertical: 11, paddingHorizontal: 15, borderRadius: 18, backgroundColor: colors.text },
  told: { color: colors.page, fontWeight: "500" },
  tip: { position: "absolute", top: -5, width: TIP, height: TIP, borderRadius: 2, backgroundColor: colors.text, transform: [{ rotate: "45deg" }] },
});
