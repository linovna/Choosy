import type { Playlist } from "@choosy/shared/api";
import { thumbnail } from "@choosy/shared/cover-size";
import { rankingLine, useLine } from "@choosy/shared/duel-line";
import { t } from "@choosy/shared/i18n";
import { duelsToNext } from "@choosy/shared/next-up";
import { recordOf } from "@choosy/shared/ranking";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { Cover } from "@/design/cover";
import { Fade } from "@/design/fade";
import { Icon } from "@/design/icon";
import { Part } from "@/design/part";
import { Ring } from "@/design/progress";
import { Row } from "@/design/row";
import { colors } from "@/design/theme";
import { useSound } from "@/device/player";
import { pictureAt } from "@/device/site";
import { useAnswers } from "@/duel/answers";
import { Deck } from "@/duel/deck";
import { lineOf } from "@/duel/lines";
import { TOP_CORNER } from "@/duel/picture";
import { waitingDuel } from "@/home/waiting-duel";
import { useIsShown } from "@/pages/pager";

/** Wider than it is high: the page goes on under it. */
const SHAPE = 0.82;
/** What melts into the page, and how far the line under it goes up over that, in points. */
const FOOT = 86;
const OVER = 62;

function lineOfHome(playlistId: number) {
  const line = lineOf(rankingLine(playlistId));
  const waiting = line.get().duel ? undefined : waitingDuel.of(playlistId);
  if (waiting) line.first({ ...waiting, to: { playlist_id: playlistId } });
  return line;
}

/** The same card from one edge of the screen to the other, melting into the page. The first answer counts, and the rest goes on over the whole screen, with the duels that are ready here. */
export function NextDuel({ playlist, isFirst = false }: { playlist: Playlist; /** Nothing is begun yet. */ isFirst?: boolean }) {
  const router = useRouter();
  const id = playlist.playlist_id;
  const [line] = useState(() => lineOfHome(id));
  const { duel, behind, outcome, answers, error } = useLine(line);
  const { knows, choose } = useAnswers(line);
  const isShown = useIsShown();
  const width = Math.min(useWindowDimensions().width, 480);
  const height = Math.round(width * SHAPE);
  useSound(isShown);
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

  const { record, next, progress } = recordOf(playlist);
  if (error && !duel) return null;
  const inside = (
    <>
      <View style={[styles.deck, { width, height }]}>
        <Glow url={playlist.picture_med} width={width} height={height} />
        {duel && <Deck isAlone size={width} height={height} foot={FOOT} line={line} hasArtists={playlist.kind !== "album"} isHint={!knows} onChoose={choose} />}
      </View>
      <View accessibilityHint={t("Opens its duels")}>
        <Row
          isOver
          before={
            <Ring record={record} done={Math.max(0.03, progress)} size={46} thickness={3.5}>
              <Cover url={playlist.picture_med} size={34} corner={17} />
            </Ring>
          }
          title={playlist.title}
          detail={next && duelsToNext(playlist)}
          after={<Icon name="next" size={20} color={colors.quiet} />}
          onPress={() => router.push({ pathname: "/duel/[id]", params: { id } })}
        />
      </View>
    </>
  );
  // Two songs and a seam say what it is, except the first time.
  return playlist.nb_comparisons === 0 && isFirst ? <Part title={t("Your first duel")}>{inside}</Part> : <View style={styles.bare}>{inside}</View>;
}

/** The cover, blurred, in the shape of the card: seen until the card has its own. */
function Glow({ url, width, height }: { url: string | null; width: number; height: number }) {
  return (
    <View style={styles.glow} pointerEvents="none">
      <Image source={url && pictureAt(thumbnail(url) ?? url)} blurRadius={20} contentFit="cover" style={[styles.picture, { height: width, top: (height - width) / 2 }]} accessible={false} />
      <View style={[StyleSheet.absoluteFill, styles.dark]} />
      <Fade from={1} to={0.62} />
    </View>
  );
}

const styles = StyleSheet.create({
  deck: { alignSelf: "center", marginBottom: -OVER },
  // As far from what comes before as a part with a heading.
  bare: { paddingTop: 34 },
  glow: { ...StyleSheet.absoluteFill, overflow: "hidden", borderTopLeftRadius: TOP_CORNER, borderTopRightRadius: TOP_CORNER },
  // Its blurred sides stay out of sight.
  picture: { position: "absolute", left: "-8%", right: "-8%" },
  dark: { backgroundColor: "rgba(15, 13, 19, 0.3)" },
});
