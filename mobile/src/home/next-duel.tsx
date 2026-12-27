import type { Playlist } from "@choosy/shared/api";
import { rankingLine, useLine } from "@choosy/shared/duel-line";
import { t } from "@choosy/shared/i18n";
import { duelsToNext } from "@choosy/shared/next-up";
import { recordOf } from "@choosy/shared/ranking";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Cover } from "@/design/cover";
import { Part, Tile } from "@/design/part";
import { Words } from "@/design/words";
import { useSound } from "@/device/player";
import { useAnswers } from "@/duel/answers";
import { Deck } from "@/duel/deck";
import { lineOf } from "@/duel/lines";
import { cornerOf } from "@/duel/picture";
import { useIsShown } from "@/pages/pager";
import { RingedRecord } from "@/records/badge";

const SIZE = 212;

/** The same card, in small. The first answer counts, and the rest goes on over the whole screen, with the duels that are ready here. */
export function NextDuel({ playlist, isFirst = false }: { playlist: Playlist; /** Nothing is begun yet. */ isFirst?: boolean }) {
  const router = useRouter();
  const id = playlist.playlist_id;
  const [line] = useState(() => lineOf(rankingLine(id)));
  const { duel, outcome, answers, error, isPaused } = useLine(line);
  const { knows, choose } = useAnswers(line);
  const isShown = useIsShown();
  useSound(isShown);
  useEffect(() => (isShown ? line.open() : undefined), [isShown, line]);

  // Once the result of an answer given here has been seen.
  const [count, setCount] = useState(answers.length);
  const isAnswered = isShown && !outcome && answers.length > count;
  if (!isShown && count !== answers.length) setCount(answers.length);
  useEffect(() => {
    if (isAnswered) router.push({ pathname: "/duel/[id]", params: { id } });
  }, [isAnswered, router, id]);

  const { next } = recordOf(playlist);
  if (error && !duel) return null;
  return (
    <Part title={playlist.nb_comparisons === 0 && isFirst ? t("Your first duel") : t("Your next duel")}>
      <Tile url={playlist.picture_med} style={styles.tile}>
        <View style={styles.deck}>
          {duel && !isPaused ? (
            <Deck isAlone size={SIZE} line={line} hasArtists={playlist.kind !== "album"} isHint={!knows} onChoose={choose} />
          ) : (
            <Cover url={playlist.picture_big} size={SIZE} corner={cornerOf(SIZE)} />
          )}
        </View>
        <Pressable accessibilityRole="button" accessibilityHint={t("Opens its duels")} onPress={() => router.push({ pathname: "/duel/[id]", params: { id } })} style={styles.beside}>
          <Words kind="strong" numberOfLines={4} maxFontSizeMultiplier={1.2}>
            {playlist.title}
          </Words>
          <View style={styles.record}>
            <RingedRecord playlist={playlist} size={54} />
            {next && (
              <Words kind="small" quiet maxFontSizeMultiplier={1.2}>
                {duelsToNext(playlist)}
              </Words>
            )}
          </View>
        </Pressable>
      </Tile>
    </Part>
  );
}

const styles = StyleSheet.create({
  tile: { flexDirection: "row", alignItems: "center", gap: 16, padding: 12 },
  deck: { width: SIZE, height: SIZE },
  beside: { flex: 1, minWidth: 0, minHeight: SIZE, justifyContent: "space-between", gap: 12, paddingVertical: 8, paddingRight: 4 },
  record: { gap: 8 },
});
