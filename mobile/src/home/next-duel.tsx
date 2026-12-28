import type { Playlist } from "@choosy/shared/api";
import { thumbnail } from "@choosy/shared/cover-size";
import { rankingLine, useLine } from "@choosy/shared/duel-line";
import { t } from "@choosy/shared/i18n";
import { duelsToNext } from "@choosy/shared/next-up";
import { recordOf } from "@choosy/shared/ranking";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, useWindowDimensions, View, type ImageStyle } from "react-native";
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
import { waitingDuel } from "@/home/waiting-duel";
import { useIsShown } from "@/pages/pager";

/** Wider than it is high: the page goes on under it. */
const SHAPE = 0.82;
/** What melts into the page, and how far the line under it goes up over that, in points. */
const FOOT = 86;
const OVER = 62;
/** How far the colours of the cover go above it, behind the heading, in points. */
const ABOVE = 64;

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
  return (
      <Part title={playlist.nb_comparisons === 0 && isFirst ? t("Your first duel") : t("Your next duel")}>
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
      </Part>
  );
}

/** The cover, blurred, where the card draws it: seen until the card has its own. Above, its reflection, so that its colours go on behind the heading. */
function Glow({ url, width, height }: { url: string | null; width: number; height: number }) {
  const top = (height - width) / 2;
  const picture = (place: ImageStyle) => <Image source={url && pictureAt(thumbnail(url) ?? url)} blurRadius={20} contentFit="cover" style={[styles.picture, { height: width }, place]} accessible={false} />;
  return (
    <View style={styles.glow} pointerEvents="none">
      <View style={[styles.cut, { height: ABOVE }]}>{picture({ bottom: top, transform: [{ scaleY: -1 }] })}</View>
      <View style={[styles.cut, { height }]}>{picture({ top })}</View>
      <View style={[StyleSheet.absoluteFill, styles.dark]} />
      <Fade from={0} to={0.36} />
      <Fade from={1} to={0.62} />
    </View>
  );
}

const styles = StyleSheet.create({
  // Under the heading, which its colours reach.
  deck: { alignSelf: "center", marginBottom: -OVER, zIndex: -1 },
  glow: { position: "absolute", left: 0, right: 0, top: -ABOVE, bottom: 0 },
  cut: { overflow: "hidden" },
  // Its blurred sides stay out of sight.
  picture: { position: "absolute", left: "-8%", right: "-8%" },
  dark: { backgroundColor: "rgba(15, 13, 19, 0.3)" },
});
