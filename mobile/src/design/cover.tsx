import { thumbnail } from "@choosy/shared/cover-size";
import { Image } from "expo-image";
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

/** The cover of an album or of a playlist. What is written next to it says its name. */
export function Cover({ url, size, corner = 5, style }: CoverProps) {
  const shape = { width: size, height: size, borderRadius: corner };
  if (!url) return <View style={[styles.empty, shape, style]} />;
  return (
    <Image
      source={pictureAt(size <= SMALL ? (thumbnail(url) ?? url) : url)}
      recyclingKey={url}
      transition={120}
      cachePolicy="memory-disk"
      style={[styles.empty, shape, style]}
      accessible={false}
    />
  );
}

const styles = StyleSheet.create({ empty: { backgroundColor: colors.raised } });
