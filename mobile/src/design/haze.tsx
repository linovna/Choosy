import { thumbnail } from "@choosy/shared/cover-size";
import { Image } from "expo-image";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { pictureAt } from "@/device/site";
import { colors } from "@/design/theme";

/** The colours of a cover, behind everything: too blurred to be a picture, and dark enough to be read over. */
export function Haze({ url, style }: { url: string | null | undefined; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.all, style]} pointerEvents="none">
      {url && <Image source={pictureAt(thumbnail(url) ?? url)} blurRadius={34} contentFit="cover" transition={400} style={styles.picture} accessible={false} />}
      <View style={[StyleSheet.absoluteFill, styles.dark]} />
    </View>
  );
}

const styles = StyleSheet.create({
  all: { overflow: "hidden", backgroundColor: colors.page },
  // Its blurred sides stay out of sight.
  picture: { position: "absolute", top: "-18%", bottom: "-18%", left: "-18%", right: "-18%" },
  dark: { backgroundColor: "rgba(15, 13, 19, 0.58)" },
});
