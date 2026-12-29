import { api } from "@choosy/shared/api";
import { useLine } from "@choosy/shared/duel-line";
import { t } from "@choosy/shared/i18n";
import { useIsFocused, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Haze } from "@/design/haze";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useAwake } from "@/device/awake";
import { useSound } from "@/device/player";
import { useAnswers } from "@/duel/answers";
import { Deck } from "@/duel/deck";
import { useMusic } from "@/duel/music";
import { useCardSize } from "@/duel/screen";
import { FirstLine } from "@/first/first-line";
import { Intro, intro } from "@/first/intro";

/** The very first screen: a few words on what the app is, once, then duels to try it. */
export default function First() {
  const router = useRouter();
  const { bottom, left, right } = useSafeAreaInsets();
  const { size, top } = useCardSize();
  const [line, setLine] = useState(() => new FirstLine());
  const { duel } = useLine(line);
  const { chosen, choose } = useAnswers(line, { isTaste: true });
  const [hasChosen, setHasChosen] = useState(false);
  const [isIntroduced, setIntroduced] = useState(intro.isSeen);

  // What comes after these duels asks the server.
  useEffect(() => api.wake(), []);

  const isFocused = useIsFocused();
  const isPlaying = isFocused && isIntroduced;
  useSound(isPlaying);
  useMusic(line, isPlaying);
  const stay = useAwake(isPlaying);
  useEffect(() => {
    if (duel) return;
    router.push({ pathname: "/by-heart", params: { liked: line.liked.join() } });
    // Ready again for whoever comes back.
    const timer = setTimeout(() => setLine(new FirstLine()), 600);
    return () => clearTimeout(timer);
  }, [duel, line, router]);

  const known = (
    <Pressable accessibilityRole="button" onPress={() => router.push("/sign-in")} style={({ pressed }) => [styles.known, pressed && styles.pressed]}>
      <Words quiet>{t("Already on Choosy? <b>Sign in</b>", { b: (words) => <Words kind="strong">{words}</Words> })}</Words>
    </Pressable>
  );
  if (!isIntroduced)
    return (
      <Intro
        onDone={() => {
          intro.seen();
          setIntroduced(true);
        }}
      >
        {known}
      </Intro>
    );
  return (
    <View style={styles.all} onTouchStart={stay}>
      <Haze url={duel?.track_a.track.cover_url} />
      <View pointerEvents="box-none" style={[styles.free, { left, right }]}>
      <View style={[styles.question, { height: top - 20 }]}>
        <Words kind="title" numberOfLines={1} adjustsFontSizeToFit style={styles.title}>
          {t("Which one do you prefer?")}
        </Words>
      </View>
      <View style={[styles.deck, { top, width: size, height: size, marginLeft: -size / 2 }]}>
        <Deck
          size={size}
          line={line}
          hasArtists
          isHint={!hasChosen}
          chosen={chosen}
          onChoose={(side, isStrong) => {
            setHasChosen(true);
            choose(side, isStrong);
          }}
        />
      </View>
      <Words quiet style={[styles.how, { top: top + size + 26 }]}>
        {t("Tap to listen, swipe to choose")}
      </Words>
      <View style={[styles.low, { bottom: Math.max(bottom, 12) }]}>{known}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: colors.page },
  question: { justifyContent: "flex-end", paddingHorizontal: SIDE },
  title: { textAlign: "center", fontSize: 32, lineHeight: 36 },
  free: { position: "absolute", top: 0, bottom: 0 },
  deck: { position: "absolute", left: "50%" },
  how: { position: "absolute", left: SIDE, right: SIDE, textAlign: "center" },
  low: { position: "absolute", alignSelf: "center" },
  known: { alignSelf: "center", minHeight: 48, paddingHorizontal: 20, justifyContent: "center" },
  pressed: { opacity: 0.6 },
});
