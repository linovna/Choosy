import type { FeaturedMusic, Playlist } from "@choosy/shared/api";
import { enlarged } from "@choosy/shared/cover-size";
import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { albumQuery, friendRankingsQuery, tracksQuery, useMe } from "@choosy/shared/queries";
import { duelsToNext } from "@choosy/shared/next-up";
import { recordOf } from "@choosy/shared/ranking";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useEffect, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from "react-native-reanimated";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Faces } from "@/design/face";
import { Icon } from "@/design/icon";
import { Part, Tile, TILE_CORNER } from "@/design/part";
import { useRoom } from "@/design/room";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useAdd } from "@/music/bring";
import { Record } from "@/records/record";

const b = (words: ReactNode) => <Words kind="small" style={styles.bold}>{words}</Words>;

const AROUND = 16;
const INSIDE = 20;
/** How far the record is out of its sleeve, as a share of it: before the first duel, then just before gold. */
const [PEEKS, LEAVES] = [0.3, 0.52];

function useShape() {
  const width = Math.min(useRoom(), 480) - 2 * AROUND;
  return { width, sleeve: Math.round((width - 2 * INSIDE) / (1 + LEAVES)) };
}

/** By the clock of the phone, as the album itself: `albumOfTheWeek`. */
const untilWhen = () => (new Date().getDay() === 0 ? t("Last day") : t("Until Sunday"));

/** The gold record to win, in its sleeve: each duel takes it out a little more. Never in the skin one wears: few of them look like gold. */
function Sleeve({ cover, size, progress }: { cover: string | null; size: number; progress: number }) {
  const isReduced = useReducedMotion();
  const disc = Math.round(size * 0.94);
  const goal = size * (PEEKS + (LEAVES - PEEKS) * progress);
  const out = useSharedValue(isReduced ? goal : 0);
  useEffect(() => out.set(isReduced ? goal : withDelay(350, withSpring(goal, { stiffness: 60, damping: 14 }))), [goal, isReduced, out]);
  // It rolls as it goes.
  const rolls = useAnimatedStyle(() => ({ transform: [{ translateX: out.value + size - disc }, { rotate: `${(out.value / disc) * 115}deg` }] }));
  return (
    <View style={{ height: size }} accessible={false}>
      <Animated.View style={[styles.disc, { top: (size - disc) / 2 }, rolls]}>
        <Record record="gold" skin="classic" size={disc} />
      </Animated.View>
      <View style={[styles.sleeve, { width: size, height: size }]}>
        <Image source={cover} style={[StyleSheet.absoluteFill, styles.picture]} contentFit="cover" transition={200} accessible={false} />
      </View>
    </View>
  );
}

/** The rendezvous: one album, the same for everyone. Once mine is ranked, what everyone thinks. */
export function Weekly({ album, mine }: { album: FeaturedMusic; mine: Playlist | undefined }) {
  const router = useRouter();
  const { width, sleeve } = useShape();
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
        style={({ pressed }) => pressed && styles.pressed}
      >
        <Tile url={cover} style={[styles.card, { width }]}>
          <Sleeve cover={cover} size={sleeve} progress={hasBegun ? progress : 0} />
          <View>
            <Words kind="heading" numberOfLines={2} style={styles.title}>
              {album.title}
            </Words>
            <View style={styles.line}>
              <Words quiet numberOfLines={1} style={[styles.artist, styles.grows]}>
                {album.artist}
              </Words>
              <Words kind="small" quiet>
                {untilWhen()}
              </Words>
            </View>
          </View>
          {first && (
            <View style={styles.they}>
              <Faces people={friends.slice(0, 3)} size={26} around="#2b2833" />
              <Words kind="small" numberOfLines={1} style={styles.grows}>
                {others.length ? tn(others.length, "{name} and {n} other ranked it", "{name} and {n} others ranked it", { name: first.username }) : t("{name} ranked it", { name: first.username })}
              </Words>
            </View>
          )}
          <View style={styles.end}>
            <Button
              title={hasBegun ? t("Continue") : t("Rank it")}
              label={hasBegun ? t("Keep ranking {title}", { title: album.title }) : t("Rank {title}", { title: album.title })}
              kind="white"
              isDuel
              isBusy={add.isPending}
              onPress={() => (mine ? toDuel(mine) : add.mutate({ kind: "album", id: album.album_id, title: album.title }))}
            />
            <Words kind="small" quiet style={styles.goal}>
              {hasBegun ? duelsToNext(mine) : t("A gold record to win")}
            </Words>
          </View>
        </Tile>
      </Pressable>
    </Part>
  );
}

/** Its place, until the server says which one it is. */
export function WeeklyToCome() {
  const { width, sleeve } = useShape();
  return (
    <Part title={t("Album of the week")}>
      <View style={[styles.toCome, { width, height: sleeve + 210 }]} />
    </Part>
  );
}

const styles = StyleSheet.create({
  card: { alignSelf: "center", padding: INSIDE, gap: 16 },
  toCome: { alignSelf: "center", borderRadius: TILE_CORNER, backgroundColor: colors.card },
  pressed: { transform: [{ scale: 0.98 }] },
  disc: { position: "absolute", left: 0 },
  sleeve: { borderRadius: 6, backgroundColor: colors.raised, shadowColor: "#000", shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 4, height: 4 } },
  picture: { borderRadius: 6 },
  title: { fontSize: 26, lineHeight: 29, letterSpacing: -0.6 },
  line: { flexDirection: "row", alignItems: "baseline", gap: 14 },
  artist: { fontSize: 16, lineHeight: 21, paddingTop: 2 },
  end: { gap: 10 },
  goal: { textAlign: "center" },
  they: { flexDirection: "row", alignItems: "center", gap: 10 },
  grows: { flex: 1, minWidth: 0 },
  done: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 8, paddingHorizontal: SIDE },
  dim: { backgroundColor: colors.card },
  bold: { fontWeight: "600", color: colors.text },
});
