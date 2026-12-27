import type { Playlist } from "@choosy/shared/api";
import { nth } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { useQueries } from "@tanstack/react-query";
import { ScrollView, StyleSheet, View } from "react-native";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { useNumbers } from "@/device/numbers";
import { placesOf, songsQuery, useVersions, type Song } from "@choosy/shared/versions";
import { Whose } from "@/ranking/whose";

/** Each ranking is one request, unless it was already looked at. */
const MOST = 12;

/** The place that each of us gives a song. Nothing when I am the only one. */
export function Places({ playlist, trackId }: { playlist: Playlist; trackId: number }) {
  const versions = useVersions(playlist, playlist)
    .filter((v) => !v.isUnranked && !v.toReveal)
    .slice(0, MOST);
  const answers = useQueries({ queries: versions.map((v) => songsQuery(v)) });
  const known = versions.flatMap((version, i) => {
    const songs = (answers[i]?.data as Song[] | undefined) ?? [];
    const place = placesOf(songs).get(trackId);
    return place ? [{ ...version, place, figure: songs.find((song) => song.track.track_id === trackId)!.figure }] : [];
  });
  const hasNumbers = useNumbers();
  // Mine alone says nothing more than the ranking, except its rating.
  if (known.length < (hasNumbers ? 1 : 2)) return null;
  return (
    // In a view of its own: the sheet of the system takes a scroll view among its first ones for its whole content.
    <View collapsable={false}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.line}>
        {known.map(({ key, name, title, place, figure, ...version }) => (
          <View key={key} accessible accessibilityLabel={hasNumbers ? t("{ranking}: {place}, rating: {rating}", { ranking: title, place: nth(place), rating: figure }) : t("{ranking}: {place}", { ranking: title, place: nth(place) })} style={styles.one}>
            <Whose of={version} size={44} />
            <Words kind="strong">{nth(place)}</Words>
            {hasNumbers && (
              <Words maxFontSizeMultiplier={1.2} style={styles.figure}>
                {figure}
              </Words>
            )}
            <Words maxFontSizeMultiplier={1.2} numberOfLines={1} style={styles.name}>
              {name}
            </Words>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { gap: 3, paddingHorizontal: 12, paddingTop: 18 },
  one: { width: 68, alignItems: "center", gap: 2 },
  figure: { fontSize: 14.5, lineHeight: 18, fontVariant: ["tabular-nums"] },
  name: { fontSize: 13.5, lineHeight: 18, color: colors.quiet },
});
