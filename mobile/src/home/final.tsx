import { isWaiting, playersOf } from "@choosy/shared/final";
import type { Final } from "@choosy/shared/api";
import { plural, tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useRoom } from "@/design/room";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Part, TILE_CORNER } from "@/design/part";
import { Bar } from "@/design/progress";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

const MARGIN = 16;

/** Rare, so before the rest: the first final, one left halfway, or new songs that want a place in the five. */
export function FinalDoor({ final }: { final: Final }) {
  const router = useRouter();
  const width = useRoom();
  if (!isWaiting(final)) return null;
  const players = playersOf(final);
  const isNew = final.is_decided;
  // Several songs may come from the same album, whose cover is there once.
  const covers = [...new Set(players.map(({ track }) => track.cover_url))];
  const across = Math.min(covers.length, 4);
  const shown = covers.slice(0, Math.floor(covers.length / across) * across).slice(0, 12);
  const isAlone = shown.length === 1;
  const wide = width - 2 * MARGIN;
  const size = wide / across;
  const one = players.length === 1 ? players[0] : undefined;
  const isHalfway = !isNew && final.progress > 0;
  return (
    <Part title={t("The final")} note={isNew ? plural(players.length, "new song", "new songs") : plural(players.length, "song")}>
      <View style={styles.card}>
        <View accessible={false} style={[styles.covers, isAlone && { height: wide * 0.62 }]}>
          {shown.map((url) => (
            <Cover key={url} url={url} size={size} corner={0} style={isAlone && { marginTop: -wide * 0.19 }} />
          ))}
        </View>
        <View style={styles.low}>
          <Words kind="heading" style={styles.question}>
            {one
              ? t("{title} wants a place in your five", { title: one.track.title })
              : isNew
                ? tn(players.length, "{n} song wants a place in your five", "{n} songs want a place in your five")
                : t("Which song is your number one?")}
          </Words>
          {isHalfway && <Bar record={undefined} done={final.progress} />}
          <Button title={isNew ? (one ? t("Let it play") : t("Let them play")) : isHalfway ? t("Keep going") : t("Play the final")} kind="white" isDuel={!isNew} onPress={() => router.push("/final")} />
        </View>
      </View>
    </Part>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: MARGIN, borderRadius: TILE_CORNER, overflow: "hidden", backgroundColor: colors.card },
  covers: { flexDirection: "row", flexWrap: "wrap", overflow: "hidden" },
  low: { padding: 20, paddingTop: 18, gap: 16 },
  question: { fontSize: 24, lineHeight: 28, letterSpacing: -0.6 },
});
