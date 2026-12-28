import { api } from "@choosy/shared/api";
import { areEyes, titleOfEyes, type EyesName } from "@choosy/shared/eyes/names";
import { t } from "@choosy/shared/i18n";
import { skinsQuery, useProfileMutation } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import kept from "expo-sqlite/kv-store";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, StyleSheet } from "react-native";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import { Button } from "@/design/button";
import { soft } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { Stage } from "@/duel/stage";
import { Eyes, type EyesHandle } from "@/mascot/eyes";

/** The eyes already celebrated on this phone: each one once, even before the collection is opened. */
const KEY = "eyes-celebrated";
const celebrated = () => JSON.parse(kept.getItemSync(KEY) ?? "[]") as string[];

/** Eyes just earned and not celebrated yet. `isAsked`: only when it is time for it. */
export function useEyesWon(isAsked: boolean) {
  const { data: skins } = useQuery({ ...skinsQuery, enabled: isAsked });
  const [seen, setSeen] = useState(celebrated);
  const skin = isAsked ? skins?.find(({ name, is_new, is_earned }) => is_new && is_earned && areEyes(name) && name !== "eyes" && !seen.includes(name)) : undefined;
  if (!skin) return null;
  const done = () => {
    const next = [...celebrated(), skin.name];
    kept.setItemSync(KEY, JSON.stringify(next));
    setSeen(next);
  };
  return { eyes: skin.name as EyesName, how: skin.how, done };
}

/** Rarer than any record. */
export function EyesWon({ eyes, how, done }: NonNullable<ReturnType<typeof useEyesWon>>) {
  const { mutate: wear, isPending } = useProfileMutation(api.chooseSkin);
  const drawing = useRef<EyesHandle>(null);
  useEffect(() => {
    feel.win();
    AccessibilityInfo.announceForAccessibility(t("New eyes: {name}", { name: titleOfEyes(eyes) }));
    const timer = setTimeout(() => drawing.current?.play("delight"), 700);
    return () => clearTimeout(timer);
  }, [eyes]);
  return (
    <Stage
      actions={
        <>
          <Button title={t("Wear them")} isBusy={isPending} onPress={() => wear(eyes, { onSuccess: done })} />
          <Button title={t("Not now")} kind="plain" onPress={done} />
        </>
      }
    >
      <Animated.View entering={ZoomIn.duration(600).easing(soft)} style={styles.eyes}>
        <Eyes ref={drawing} height={150} skin={eyes} life="lively" />
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(500).duration(420)}>
        <Words quiet style={styles.words}>
          {t("New eyes")}
        </Words>
        <Words kind="title" style={styles.words}>
          {titleOfEyes(eyes)}
        </Words>
        {how && <Words style={[styles.words, styles.how]}>{how}</Words>}
      </Animated.View>
    </Stage>
  );
}

const styles = StyleSheet.create({
  eyes: { marginBottom: 30 },
  words: { textAlign: "center" },
  how: { paddingTop: 8 },
});
