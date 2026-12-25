import { thumbnail } from "@choosy/shared/cover-size";
import { Image } from "expo-image";
import { useState } from "react";
import { StyleSheet, View, type StyleProp, type ImageStyle } from "react-native";
import { colors } from "@/design/theme";
import { pictureAt } from "@/device/site";

interface CoverProps {
  url: string | null;
  size: number;
  /** Nearly square, as a real one: from 4 to 6, 8 for the largest. */
  corner?: number;
  style?: StyleProp<ImageStyle>;
}

/** Up to this width, in points, the small picture of Deezer is as sharp as the large one. */
const SMALL = 84;

/** Already on the phone, it is there at once: it only fades in when it had to come. */
const FADE = { duration: 120, skipOnCacheHit: "all" } as const;
/** Asked again this long after it failed, in ms, a few times: nothing else would bring it, once the network is back. */
const AGAIN = 4000;
const TIMES = 4;

/** The cover of an album or of a playlist. What is written next to it says its name. */
export function Cover({ url, size, corner = 5, style }: CoverProps) {
  const [failed, setFailed] = useState(0);
  const shape = { width: size, height: size, borderRadius: corner };
  if (!url) return <View style={[styles.empty, shape, style]} />;
  return (
    <Image
      key={failed}
      onError={() => failed < TIMES && setTimeout(() => setFailed(failed + 1), AGAIN * 2 ** failed)}
      source={pictureAt(size <= SMALL ? (thumbnail(url) ?? url) : url)}
      recyclingKey={url}
      transition={FADE}
      cachePolicy="memory-disk"
      style={[styles.empty, shape, style]}
      accessible={false}
    />
  );
}

const styles = StyleSheet.create({ empty: { backgroundColor: colors.raised } });
