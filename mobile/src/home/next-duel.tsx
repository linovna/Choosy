import type { Playlist } from "@choosy/shared/api";
import { rankingLine, useLine } from "@choosy/shared/duel-line";
import { t } from "@choosy/shared/i18n";
import { duelsToNext } from "@choosy/shared/next-up";
import { recordOf } from "@choosy/shared/ranking";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from "react-native";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Icon } from "@/design/icon";
import { LOW, Part, Tile } from "@/design/part";
import { Ring } from "@/design/progress";
import { Row } from "@/design/row";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useSound } from "@/device/player";
import { useAnswers } from "@/duel/answers";
import { Deck } from "@/duel/deck";
import { lineOf } from "@/duel/lines";
import { useMusicAhead } from "@/duel/music";
import { waitingDuel } from "@/home/waiting-duel";
import { useIsShown } from "@/pages/pager";

const AROUND = 16;
/** Wider than it is high: its music is under it, in the same card. */
const SHAPE = 0.76;
/** What it is about, at its bottom. */
const UNDER = 66;

function lineOfHome(playlistId: number) {
  const line = lineOf(rankingLine(playlistId));
  const waiting = line.get().duel ? undefined : waitingDuel.of(playlistId);
  if (waiting) line.first({ ...waiting, to: { playlist_id: playlistId } });
  return line;
}

function useShape() {
  const width = Math.min(useWindowDimensions().width, 480) - 2 * AROUND;
  return { width, height: Math.round(width * SHAPE) };
}

/** Its place, while the first album picked is being added. */
export function NextDuelToCome({ cover }: { cover: string | null | undefined }) {
  const { width, height } = useShape();
  return (
    <Part title={t("Your first duel")}>
      <Tile url={cover} style={[styles.card, styles.toCome, { width, height: height + UNDER }]}>
        <ActivityIndicator color={colors.text} />
      </Tile>
    </Part>
  );
}

/** The same duel in a card, which says at its bottom what it is about. The first answer counts, and the rest goes on over the whole screen, with the duels that are ready here. */
export function NextDuel({ playlist, isFirst = false }: { playlist: Playlist; /** Nothing is begun yet. */ isFirst?: boolean }) {
  const router = useRouter();
  const id = playlist.playlist_id;
  const [line] = useState(() => lineOfHome(id));
  const { duel, behind, outcome, answers, error } = useLine(line);
  const { choose } = useAnswers(line);
  const isShown = useIsShown();
  const { width, height } = useShape();
  useSound(isShown);
  useMusicAhead(line, isShown);
  // One duel is no session: no pause before it.
  useEffect(() => (isShown ? line.open(true) : undefined), [isShown, line]);
  const waiting = outcome ? behind : duel;
  useEffect(() => waitingDuel.keep(id, waiting), [id, waiting]);

  // Once the result of an answer given here has been seen.
  const [count, setCount] = useState(answers.length);
  const isAnswered = isShown && !outcome && answers.length > count;
  if (!isShown && count !== answers.length) setCount(answers.length);
  useEffect(() => {
    if (isAnswered) router.push({ pathname: "/duel/[id]", params: { id } });
  }, [isAnswered, router, id]);

  // What is above the card waits for its result to be seen: gone at once, the card would move while one looks at it.
  const above = playlist.nb_comparisons > 0 || !isFirst ? "next" : "how";
  const [shownAbove, setShownAbove] = useState(above);
  if (shownAbove !== above && !outcome && !isAnswered) setShownAbove(above);

  const { record, next, progress } = recordOf(playlist);
  if (error && !duel) return null;
  const inside = (
    // Its colours are there until the covers are.
    <Tile url={playlist.picture_med} style={[styles.card, { width }]}>
      <View style={{ height }}>
        {duel && <Deck isAlone isInside size={width} height={height} line={line} hasArtists={playlist.kind !== "album"} isHint={shownAbove === "how"} onChoose={choose} />}
      </View>
      <View accessibilityHint={t("Opens its ranking")} style={styles.low}>
        <Row
          isOver
          before={
            <Ring record={record} done={Math.max(0.03, progress)} size={46} thickness={3.5}>
              <Cover url={playlist.picture_med} size={34} corner={17} />
            </Ring>
          }
          title={playlist.title}
          detail={next && duelsToNext(playlist)}
          after={<Icon name="next" size={20} color={colors.text} />}
          onPress={() => router.push({ pathname: "/ranking/[id]", params: { id } })}
        />
      </View>
    </Tile>
  );
  return (
    <Part title={shownAbove === "next" ? t("Your next duel") : t("Your first duel")}>
      {shownAbove === "how" && (
        <Words quiet style={styles.how}>
          {t("Which of these two songs do you prefer? Swipe the card towards it.")}
        </Words>
      )}
      {inside}
      {/* For whoever does not dare to touch the card. */}
      {shownAbove === "how" && (
        <View style={styles.start}>
          <Button title={t("Start my ranking")} isDuel onPress={() => router.push({ pathname: "/duel/[id]", params: { id } })} />
        </View>
      )}
    </Part>
  );
}

const styles = StyleSheet.create({
  card: { alignSelf: "center" },
  toCome: { alignItems: "center", justifyContent: "center" },
  how: { paddingHorizontal: SIDE, marginTop: -4, paddingBottom: 14 },
  start: { paddingHorizontal: AROUND, paddingTop: 16 },
  low: { backgroundColor: LOW },
});
