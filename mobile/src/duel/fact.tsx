import { api, type Track } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import { Icon } from "@/design/icon";
import { colors, soft } from "@/design/theme";
import { Words } from "@/design/words";
import { openDeezer } from "@/device/deezer";

/** In ms: one listens first. */
const WAITS = 4000;
/** In ms: a song that is only passed is not asked about. */
const ASKS = 1500;

/** `year`: when its album came out, once it is known. */
export type FactOf = (track: Track, year: string | undefined) => string | null;

/**
 * A few seconds into a song, one line about it, which opens it on Deezer. Never what others think of it: it would weigh on the choice.
 * To mount with a `key` for each song, as soon as it is heard: `isHidden` while something else has its place.
 */
export function Fact({ song, factOf, isHidden }: { song: Track; factOf: FactOf; isHidden: boolean }) {
  const [waited, setWaited] = useState(0);
  useEffect(() => {
    const timers = [ASKS, WAITS].map((ms) => setTimeout(() => setWaited(ms), ms));
    return () => timers.forEach(clearTimeout);
  }, []);
  // A playlist of Deezer does not say when its songs came out.
  const { data: asked } = useQuery({ queryKey: ["release", song.track_id], queryFn: () => api.trackRelease(song.track_id), enabled: waited >= ASKS && !song.release_date, staleTime: Infinity, retry: false });
  const words = factOf(song, (song.release_date ?? asked?.release_date)?.slice(0, 4));
  if (waited < WAITS || isHidden || !words) return null;
  return (
    <Animated.View entering={FadeInDown.duration(500).easing(soft)} exiting={FadeOut.duration(200)} style={styles.fact} pointerEvents="box-none">
      <Pressable accessibilityRole="link" accessibilityLabel={words} accessibilityHint={t("Listen on Deezer")} hitSlop={12} onPress={() => openDeezer("track", song.track_id)} style={({ pressed }) => [styles.opens, pressed && styles.pressed]}>
        <Words kind="small" quiet numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.words}>
          {words}
        </Words>
        <Icon name="deezer" size={14} color={colors.quiet} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fact: { position: "absolute", top: 0, left: 0, right: 0, alignItems: "center" },
  opens: { flexDirection: "row", alignItems: "center", gap: 6, maxWidth: "100%" },
  words: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
});
