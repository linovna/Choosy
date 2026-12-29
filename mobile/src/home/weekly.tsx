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
import { LittleButton } from "@/design/button";
import { Cover } from "@/design/cover";
import { Faces } from "@/design/face";
import { Haze } from "@/design/haze";
import { Icon } from "@/design/icon";
import { LOW, Part, TILE_CORNER } from "@/design/part";
import { Bar } from "@/design/progress";
import { useRoom } from "@/design/room";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useAdd } from "@/music/bring";

const b = (words: ReactNode) => <Words kind="small" style={styles.bold}>{words}</Words>;

const AROUND = 16;
/** What is under the picture, at least. */
const LOWEST = 82;

/** The whole cover, cut only on a small phone: the button stays above the bar of the pages. */
function useShape() {
  const { height } = useWindowDimensions();
  const width = Math.min(useRoom(), 480) - 2 * AROUND;
  return { width, picture: Math.round(Math.min(width, height - 290 - LOWEST)) };
}

/** The rendezvous: one album, the same for everyone. Once mine is ranked, what everyone thinks. */
export function Weekly({ album, mine }: { album: FeaturedMusic; mine: Playlist | undefined }) {
  const router = useRouter();
  const { width, picture } = useShape();
  const { data: me } = useMe();
  const { record, progress } = mine ? recordOf(mine) : { record: undefined, progress: 0 };
  const isRanked = record !== undefined;
  const hasBegun = mine !== undefined && mine.nb_comparisons > 0;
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
      <Part title={t("Album of the week")}>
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
    <Part title={t("Album of the week")}>
      <Pressable
        // Its button says what it does: read as one, it would hide it.
        accessible={false}
        onPress={() => (mine ? router.push({ pathname: "/ranking/[id]", params: { id: mine.playlist_id } }) : see())}
        style={({ pressed }) => [styles.card, { width }, pressed && styles.pressed]}
      >
        {cover && <Haze url={cover} />}
        <Image source={cover} style={{ width, height: picture }} contentFit="cover" transition={200} accessible={false} />
        <View style={styles.low}>
          <View style={styles.line}>
            <View style={styles.grows}>
              <Words kind="heading" numberOfLines={2} style={styles.title}>
                {album.title}
              </Words>
              <Words quiet numberOfLines={1} style={styles.artist}>
                {album.artist}
              </Words>
            </View>
            <LittleButton
              title={hasBegun ? t("Continue") : t("Rank it")}
              label={hasBegun ? t("Keep ranking {title}", { title: album.title }) : t("Rank {title}", { title: album.title })}
              kind="white"
              isBusy={add.isPending}
              onPress={() => (mine ? toDuel(mine) : add.mutate({ kind: "album", id: album.album_id, title: album.title }))}
            />
          </View>
          {hasBegun && <Bar record={undefined} done={Math.max(0.03, progress)} />}
          {first && (
            <View style={styles.they}>
              <Faces people={friends.slice(0, 3)} size={26} around="#2b2833" />
              <Words kind="small" numberOfLines={1} style={styles.grows}>
                {others.length ? tn(others.length, "{name} and {n} other ranked it", "{name} and {n} others ranked it", { name: first.username }) : t("{name} ranked it", { name: first.username })}
              </Words>
            </View>
          )}
        </View>
      </Pressable>
    </Part>
  );
}

/** Its place, until the server says which one it is. */
export function WeeklyToCome() {
  const { width, picture } = useShape();
  return (
    <Part title={t("Album of the week")}>
      <View style={[styles.card, { width, height: picture + LOWEST }]} />
    </Part>
  );
}

const styles = StyleSheet.create({
  card: { alignSelf: "center", borderRadius: TILE_CORNER, overflow: "hidden", backgroundColor: colors.raised },
  pressed: { transform: [{ scale: 0.98 }] },
  low: { minHeight: LOWEST, justifyContent: "center", paddingVertical: 15, paddingLeft: 20, paddingRight: 16, gap: 13, backgroundColor: LOW },
  line: { flexDirection: "row", alignItems: "center", gap: 14 },
  title: { fontSize: 24, lineHeight: 27, letterSpacing: -0.6 },
  artist: { fontSize: 16, lineHeight: 21, paddingTop: 2 },
  they: { flexDirection: "row", alignItems: "center", gap: 10 },
  grows: { flex: 1, minWidth: 0 },
  done: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 8, paddingHorizontal: SIDE },
  dim: { backgroundColor: colors.card },
  bold: { fontWeight: "600", color: colors.text },
});
