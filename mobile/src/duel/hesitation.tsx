import { t } from "@choosy/shared/i18n";
import kept from "expo-sqlite/kv-store";
import { useEffect, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import { Icon } from "@/design/icon";
import { colors, soft } from "@/design/theme";
import { Words } from "@/design/words";
import { GOAL_HEIGHT } from "@/duel/goal";

const TOLD = "hesitation-told";
/** In ms: long enough to have heard a bit of both songs. */
const HESITATES = 12000;

/** Whether the other answers are to be explained: the first time that one stays in front of a duel, once on this phone, until it is answered. `duelId`: none while nothing is asked. */
export function useHesitation(duelId: number | undefined) {
  const [told, setTold] = useState<number>();
  useEffect(() => {
    if (duelId === undefined || kept.getItemSync(TOLD) !== null) return;
    const timer = setTimeout(() => {
      kept.setItemSync(TOLD, "yes");
      setTold(duelId);
    }, HESITATES);
    return () => clearTimeout(timer);
  }, [duelId]);
  return duelId !== undefined && told === duelId;
}

/** Under the card, above the two buttons it is about. */
export function Hesitation() {
  return (
    <Animated.View entering={FadeInDown.duration(300).easing(soft)} exiting={FadeOut.duration(200)} style={styles.tip}>
      <Words kind="strong" maxFontSizeMultiplier={1.2}>
        {t("Can’t decide?")}
      </Words>
      <View style={styles.answer}>
        <Icon name="equal" size={20} color={colors.lilac} />
        <Words kind="small" maxFontSizeMultiplier={1.2} style={styles.words}>
          {t("<b>Equal</b> if you like them as much", { b: strong })}
        </Words>
      </View>
      <View style={styles.answer}>
        <Icon name="skip" size={20} color={colors.lilac} />
        <Words kind="small" maxFontSizeMultiplier={1.2} style={styles.words}>
          {t("<b>Skip</b> if you don’t know one of them", { b: strong })}
        </Words>
      </View>
    </Animated.View>
  );
}

const strong = (words: ReactNode) => <Words kind="small" style={styles.strong}>{words}</Words>;

const styles = StyleSheet.create({
  tip: { position: "absolute", left: 0, right: 0, height: GOAL_HEIGHT, alignItems: "center", justifyContent: "center", gap: 8 },
  answer: { flexDirection: "row", alignItems: "center", gap: 9 },
  words: { flexShrink: 1 },
  strong: { fontWeight: "700" },
});
