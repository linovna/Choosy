import type { DividingDuel, Playlist } from "@choosy/shared/api";
import { asText, useLine } from "@choosy/shared/duel-line";
import { campOf, divisionLine, divisionTitle, withMe } from "@choosy/shared/home-today";
import { t } from "@choosy/shared/i18n";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { LittleButton } from "@/design/button";
import { Faces } from "@/design/face";
import { Icon } from "@/design/icon";
import { LOW, Part, Tile } from "@/design/part";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { duelTools } from "@/device/duel-tools";
import { outbox } from "@/device/outbox";
import { queries } from "@/device/queries";
import { useSound } from "@/device/player";
import { useAnswers } from "@/duel/answers";
import { Deck } from "@/duel/deck";
import { SplitLine } from "@/home/split-line";
import { useIsShown } from "@/pages/pager";

const AROUND = 16;
/** Wider than it is high: the page goes on under it. */
const SHAPE = 0.72;
const FACES = 4;

/** The duel of the day that divides my friends, or everyone: one answers it here, and sees who is on the same side. */
export const Split = ({ duel, playlist }: { duel: DividingDuel; playlist: Playlist }) => <SplitOf key={asText(duel)} duel={duel} playlist={playlist} />;

function SplitOf({ duel, playlist }: { duel: DividingDuel; playlist: Playlist }) {
  const [line] = useState(() => new SplitLine(duel, { ...duelTools, client: queries, outbox }));
  const { outcome } = useLine(line);
  const router = useRouter();
  const { choose } = useAnswers(line);
  const isShown = useIsShown();
  useSound(isShown);
  useEffect(() => line.open(), [line]);
  useEffect(() => line.know(duel), [line, duel]);
  const width = Math.min(useWindowDimensions().width, 480) - 2 * AROUND;

  const mine = outcome && campOf(outcome.verdict);
  const said = divisionLine(duel, mine);
  const isAnsweredHere = mine !== null && line.isMine;
  useEffect(() => {
    if (isAnsweredHere) AccessibilityInfo.announceForAccessibilityWithOptions(said, { queue: true });
  }, [isAnsweredHere, said]);
  const friends = mine ? withMe(duel, mine).slice(0, FACES) : [];
  return (
    <Part title={divisionTitle(duel)}>
      <Tile url={playlist.picture_med} style={[styles.tile, { width }]}>
        <View>
          <Deck isAlone isInside size={width} height={Math.round(width * SHAPE)} line={line} hasArtists={playlist.kind !== "album"} onChoose={choose} />
          {friends.length > 0 && (
            <Animated.View key={mine} entering={FadeIn.delay(220)} pointerEvents="none" accessible={false} style={[styles.faces, mine === "A" ? styles.low : styles.high]}>
              <Faces people={friends} size={46} around="#17141d" />
            </Animated.View>
          )}
          {/* Once chosen, the cover is whole: a touch goes on with its ranking. */}
          {mine && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Keep ranking {title}", { title: playlist.title })}
              onPress={() => router.push({ pathname: "/duel/[id]", params: { id: playlist.playlist_id } })}
              style={({ pressed }) => [StyleSheet.absoluteFill, pressed && styles.pressed]}
            >
              <Animated.View entering={FadeIn.delay(320)} style={[styles.go, mine === "A" ? styles.goLow : styles.goHigh]}>
                <Icon name="next" size={22} color={colors.page} width={2.4} />
              </Animated.View>
            </Pressable>
          )}
        </View>
        <View style={styles.under}>
          <Words kind="strong" style={styles.said}>
            {said}
          </Words>
          {mine && (line.isMine || duel.comparison_id !== null) && <LittleButton title={t("Undo")} kind="calm" onPress={() => void line.undo(duel.comparison_id)} />}
        </View>
      </Tile>
    </Part>
  );
}

const styles = StyleSheet.create({
  tile: { alignSelf: "center" },
  // In the corner across from the title of the winner.
  faces: { position: "absolute" },
  low: { right: 18, bottom: 18 },
  high: { left: 18, top: 18 },
  pressed: { opacity: 0.7 },
  go: { position: "absolute", width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.text },
  goLow: { left: 18, bottom: 18 },
  goHigh: { right: 18, top: 18 },
  under: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 62, paddingVertical: 11, paddingLeft: 22, paddingRight: 14, backgroundColor: LOW },
  said: { flex: 1 },
});
