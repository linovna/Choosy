import type { Playlist } from "@choosy/shared/api";
import { coverUrl } from "@choosy/shared/cover-size";
import { t } from "@choosy/shared/i18n";
import { duelsLeft } from "@choosy/shared/ranking";
import { albumOfTheWeek } from "@choosy/shared/weekly-album";
import { useRouter } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Cover } from "@/design/cover";
import { Part, Pill, Tile } from "@/design/part";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { useAdd } from "@/music/bring";
import { stateOf } from "@/records/names";

/** Nothing won yet: what is closest to gold, or something to start with. */
export function FirstRecord({ playlists }: { playlists: Playlist[] }) {
  const router = useRouter();
  const toDuel = (id: number) => router.push({ pathname: "/duel/[id]", params: { id } });
  const add = useAdd(({ playlist_id }) => toDuel(playlist_id));
  const [next] = playlists.filter((p) => p.role !== "viewer" && p.nb_tracks >= 2).sort((a, b) => Number(b.nb_comparisons > 0) - Number(a.nb_comparisons > 0) || duelsLeft(a) - duelsLeft(b));
  const album = albumOfTheWeek();
  const { title, cover } = next ? { title: next.title, cover: next.picture_big ?? next.picture_med } : { title: album.title, cover: coverUrl(album, 500) };
  const hasBegun = next !== undefined && next.nb_comparisons > 0;
  return (
    <Part title={t("Your first record")}>
      <Tile
        url={cover}
        accessibilityLabel={hasBegun ? t("{title}. {state}. Keep ranking", { title, state: stateOf(next) }) : t("{title}. Rank it to win gold", { title })}
        disabled={add.isPending}
        onPress={() => (next ? toDuel(next.playlist_id) : add.mutate({ kind: "album", id: album.id, title }))}
        style={styles.tile}
      >
        <Cover url={cover} size={112} corner={6} />
        <View style={styles.words}>
          <Words kind="strong" numberOfLines={2} style={styles.title}>
            {title}
          </Words>
          <Words kind="small">{hasBegun ? stateOf(next) : t("Rank it to win gold")}</Words>
          {add.isPending ? <ActivityIndicator color={colors.text} style={styles.adding} /> : <Pill title={hasBegun ? t("Keep ranking // a small button") : t("Rank it")} />}
        </View>
      </Tile>
    </Part>
  );
}

const styles = StyleSheet.create({
  tile: { flexDirection: "row", alignItems: "center", gap: 18, padding: 18 },
  words: { flex: 1, minWidth: 0, gap: 8 },
  title: { fontSize: 20, lineHeight: 25 },
  adding: { alignSelf: "flex-start", height: 42 },
});
