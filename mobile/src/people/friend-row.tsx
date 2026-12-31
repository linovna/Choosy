import { percent } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { useRouter } from "expo-router";
import { memo } from "react";
import { StyleSheet } from "react-native";
import { LittleButton } from "@/design/button";
import { Face } from "@/design/face";
import { Row } from "@/design/row";
import { Words } from "@/design/words";
import { ahead } from "@/device/ahead";
import type { FriendLine } from "@/people/circle";
import { FaceTo } from "@/people/face-to";

/** A friend, what there is to say of them, and how much we agree. `isTight`: among all of them. */
export const FriendRow = memo(function FriendRow({ friend: { person, line, score, toReveal }, isTight = false }: { friend: FriendLine; isTight?: boolean }) {
  const router = useRouter();
  const open = () =>
    toReveal
      ? router.push({ pathname: "/reveal/[token]", params: { token: toReveal, person: person.user_id } })
      : router.push({ pathname: "/person/[code]", params: { code: person.code } });
  const after = toReveal ? (
    <LittleButton title={t("Reveal")} onPress={open} />
  ) : (
    score !== null && (
      <Words kind={isTight ? "strong" : "heading"} maxFontSizeMultiplier={1.2} style={isTight ? styles.figure : styles.large}>
        {percent(score)}
      </Words>
    )
  );
  return (
    <Row
      before={toReveal ? <FaceTo person={person} size={isTight ? 42 : 54} /> : <Face person={person} size={isTight ? 42 : 54} />}
      title={person.username}
      detail={line}
      after={after}
      state={score === null ? undefined : t("{share} the same taste", { share: percent(score) })}
      isTight={isTight}
      onPress={open}
      onPressIn={toReveal ? undefined : () => ahead.person(person)}
    />
  );
});

const styles = StyleSheet.create({
  figure: { fontVariant: ["tabular-nums"] },
  large: { fontSize: 26, letterSpacing: -0.9 },
});
