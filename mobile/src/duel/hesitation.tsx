import { t } from "@choosy/shared/i18n";
import kept from "expo-sqlite/kv-store";
import { useEffect, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import { Icon } from "@/design/icon";
import { colors, soft } from "@/design/theme";
import { Words } from "@/design/words";
import { GOAL_HEIGHT } from "@/duel/goal";
import { lessons } from "@/duel/lessons";

/** How many times it was told, on this phone. */
const TOLD = "hesitations";
const MOST = 3;
/** In ms: long enough to have heard a bit of both songs. */
const HESITATES = 10000;

/** Already learnt in the practice duels. */
export const knowOthers = () => kept.setItemSync(TOLD, String(MOST));

/** Whether the other answers are to be explained: the first few times that one stays in front of a duel, until it is answered, unless something else was just explained. `duelId`: none while nothing is asked. */
export function useHesitation(duelId: number | undefined) {
  const [told, setTold] = useState<number>();
  useEffect(() => {
    const times = Number(kept.getItemSync(TOLD) ?? 0);
    if (duelId === undefined || duelId === told || times >= MOST || !lessons.hasRoom()) return;
    const timer = setTimeout(() => {
      lessons.told();
      kept.setItemSync(TOLD, String(times + 1));
      setTold(duelId);
    }, HESITATES);
    return () => clearTimeout(timer);
  }, [duelId, told]);
  return duelId !== undefined && told === duelId;
}

/** Under the card, above the two buttons it is about. */
export function Hesitation() {
  return (
    <Animated.View entering={FadeInDown.duration(300).easing(soft)} exiting={FadeOut.duration(200)} style={styles.tip}>
      <Words kind="strong" maxFontSizeMultiplier={1.2}>
        {t("Can’t decide?")}
      </Words>
      <Others />
    </Animated.View>
  );
}

/** What each of the two is for. */
export function Others() {
  return (
    <>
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
    </>
  );
}

const strong = (words: ReactNode) => <Words kind="small" style={styles.strong}>{words}</Words>;

const styles = StyleSheet.create({
  tip: { position: "absolute", left: 0, right: 0, height: GOAL_HEIGHT, alignItems: "center", justifyContent: "center", gap: 8 },
  answer: { flexDirection: "row", alignItems: "center", gap: 9 },
  words: { flexShrink: 1 },
  strong: { fontWeight: "700" },
});
