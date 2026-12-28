import type { FeaturedMusic, Playlist } from "@choosy/shared/api";
import { enlarged } from "@choosy/shared/cover-size";
import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { albumQuery, friendRankingsQuery, tracksQuery, useMe } from "@choosy/shared/queries";
import { recordOf } from "@choosy/shared/ranking";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Faces } from "@/design/face";
import { Fade } from "@/design/fade";
import { Icon } from "@/design/icon";
import { Part, TILE_CORNER } from "@/design/part";
import { Bar } from "@/design/progress";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useAdd } from "@/music/bring";

const b = (words: ReactNode) => <Words kind="small" style={styles.bold}>{words}</Words>;

/** The rendezvous: one album, the same for everyone. Once mine is ranked, what everyone thinks. */
export function Weekly({ album, mine }: { album: FeaturedMusic; mine: Playlist | undefined }) {
  const router = useRouter();
  // The button stays above the bar of the pages, even on a small phone.
  const { height } = useWindowDimensions();
  const { data: me } = useMe();
  const { record, progress } = mine ? recordOf(mine) : { record: undefined, progress: 0 };
  const isRanked = record !== undefined;
  const { data: friends = [] } = useQuery({ ...friendRankingsQuery("album", album.album_id), enabled: me !== undefined && !me.is_guest && !isRanked });
  const { data: ofAll } = useQuery({ ...albumQuery(album.album_id), enabled: isRanked, retry: false });
  const { data: rows } = useQuery({ ...tracksQuery(mine?.playlist_id ?? 0), enabled: isRanked });
  const favourite = rows?.[0]?.track.title;
  const theirs = ofAll?.tracks[0]?.score != null ? ofAll.tracks[0].track.title : undefined;

  const toDuel = ({ playlist_id }: Pick<Playlist, "playlist_id">) => router.push({ pathname: "/duel/[id]", params: { id: playlist_id } });
  const add = useAdd(toDuel);
  const cover = album.cover_url && enlarged(album.cover_url);
  const see = () => router.push({ pathname: "/album/[id]", params: { id: album.album_id, title: album.title, artist: album.artist, cover: cover ?? undefined } });
  const [first, ...others] = friends;
  // Nothing is left to do there: one line keeps the rendezvous.
  if (isRanked) {
    return (
      <Part title={t("Album of the week")} note={t("Until Sunday")}>
        <Pressable accessibilityRole="button" accessibilityHint={t("What everyone thinks")} onPress={see} style={({ pressed }) => [styles.done, pressed && styles.dim]}>
          <Cover url={cover} size={76} corner={6} />
          <View style={styles.grows}>
            <Words kind="strong" numberOfLines={1}>
              {album.title}
            </Words>
            {favourite && (
              <Words kind="small" quiet numberOfLines={1}>
                {t("Your favourite: <b>{title}</b>", { title: favourite, b })}
              </Words>
            )}
            {theirs && (
              <Words kind="small" quiet numberOfLines={1}>
                {t("Everyone’s: <b>{title}</b>", { title: theirs, b })}
              </Words>
            )}
          </View>
          <Icon name="next" size={20} color={colors.quiet} />
        </Pressable>
      </Part>
    );
  }
  return (
    <Part title={t("Album of the week")} note={t("Until Sunday")}>
      <Pressable
        // Its button says what it does: read as one, it would hide it.
        accessible={false}
        onPress={() => (mine ? router.push({ pathname: "/ranking/[id]", params: { id: mine.playlist_id } }) : see())}
        style={({ pressed }) => [styles.card, { minHeight: Math.min(440, height - 290) }, pressed && styles.pressed]}
      >
        <Image source={cover} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} accessible={false} />
        <View style={styles.low}>
          <Fade from={0.9} to={0} style={styles.shade} />
          <Words kind="heading" style={styles.title}>
            {album.title}
          </Words>
          <Words style={styles.artist}>{album.artist}</Words>
          {first && (
            <View style={styles.they}>
              <Faces people={friends.slice(0, 3)} size={30} around="#17141d" />
              <Words kind="small" style={styles.grows}>
                {others.length ? tn(others.length, "{name} and {n} other ranked it", "{name} and {n} others ranked it", { name: first.username }) : t("{name} ranked it", { name: first.username })}
              </Words>
            </View>
          )}
          {mine && mine.nb_comparisons > 0 && <Bar record={undefined} done={Math.max(0.03, progress)} />}
          <Button
            title={mine && mine.nb_comparisons > 0 ? t("Keep ranking") : t("Rank it")}
            kind="white"
            isBusy={add.isPending}
            onPress={() => (mine ? toDuel(mine) : add.mutate({ kind: "album", id: album.album_id, title: album.title }))}
          />
        </View>
      </Pressable>
    </Part>
  );
}

/** Its place, until the server says which one it is. */
export function WeeklyToCome() {
  const { height } = useWindowDimensions();
  return (
    <Part title={t("Album of the week")} note={t("Until Sunday")}>
      <View style={[styles.card, { minHeight: Math.min(440, height - 290) }]} />
    </Part>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, borderRadius: TILE_CORNER, overflow: "hidden", justifyContent: "flex-end", backgroundColor: colors.raised },
  pressed: { transform: [{ scale: 0.98 }] },
  low: { paddingTop: 90, paddingHorizontal: 20, paddingBottom: 20, gap: 14 },
  shade: { opacity: 0.88 },
  title: { fontSize: 32, lineHeight: 35, letterSpacing: -0.8 },
  artist: { marginTop: -10 },
  they: { flexDirection: "row", alignItems: "center", gap: 10 },
  grows: { flex: 1, minWidth: 0 },
  done: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 8, paddingHorizontal: SIDE },
  dim: { backgroundColor: colors.card },
  bold: { fontWeight: "600", color: colors.text },
});
