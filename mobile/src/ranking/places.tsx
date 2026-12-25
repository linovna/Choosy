import type { Playlist } from "@choosy/shared/api";
import { nth } from "@choosy/shared/format";
import { useQueries } from "@tanstack/react-query";
import { ScrollView, StyleSheet, View } from "react-native";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { placesOf, songsQuery, useVersions, type Song } from "@/ranking/versions";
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
    const place = placesOf((answers[i]?.data as Song[] | undefined) ?? []).get(trackId);
    return place ? [{ ...version, place }] : [];
  });
  if (known.length < 2) return null;
  return (
    // In a view of its own: the sheet of the system takes a scroll view among its first ones for its whole content.
    <View collapsable={false}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.line}>
        {known.map(({ key, name, title, people, place }) => (
          <View key={key} accessible accessibilityLabel={`${title}: ${nth(place)}`} style={styles.one}>
            <Whose people={people} size={44} />
            <Words kind="strong">{nth(place)}</Words>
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
  name: { fontSize: 13.5, lineHeight: 18, color: colors.quiet },
});
