import type { LineDuel } from "@choosy/shared/duel-line";
import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import { soft } from "@/design/theme";
import { Words } from "@/design/words";

/** In ms: one listens first. */
const WAITS = 4000;

export type FactOf = (track: LineDuel["track_a"]["track"]) => string | null;

/** A few seconds into a song, one line about it. Never what others think of it: it would weigh on the choice. To mount with a `key` for each song. */
export function Fact({ words }: { words: string }) {
  const [isTime, setTime] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setTime(true), WAITS);
    return () => clearTimeout(timer);
  }, []);
  if (!isTime) return null;
  return (
    <Animated.View entering={FadeInDown.duration(500).easing(soft)} exiting={FadeOut.duration(200)} style={styles.fact}>
      <Words kind="small" quiet numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {words}
      </Words>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ fact: { position: "absolute", top: 0, left: 0, right: 0, alignItems: "center" } });
