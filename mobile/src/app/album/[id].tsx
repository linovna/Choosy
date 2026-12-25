import { isStatus } from "@choosy/shared/account";
import { plural } from "@choosy/shared/format";
import { albumQuery, playlistsQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useSharedValue, useAnimatedScrollHandler } from "react-native-reanimated";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Fade } from "@/design/fade";
import { Foot, FOOT } from "@/design/foot";
import { Halves } from "@/design/halves";
import { Haze } from "@/design/haze";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { releaseSound } from "@/device/player";
import { useAdd } from "@/music/bring";
import { Over, OVER_HEAD } from "@/pages/over";
import { listenOnDeezer } from "@/ranking/choices";
import { COVER, TopOf } from "@/ranking/header";
import { SongRow } from "@/ranking/song-row";

const ORDERS = { disc: "The songs", everyone: "Everyone’s ranking" };

/** An album I may not have: its songs, and how everyone ranks them, for who wants to see it. */
export default function AlbumByEveryone() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  // What the search knows of it: an album that nobody ranks here is nowhere else yet.
  const { id: albumId, title, artist, cover } = useLocalSearchParams<{ id: string; title?: string; artist?: string; cover?: string }>();
  const id = Number(albumId);
  const { data: album, error } = useQuery({ ...albumQuery(id), retry: (count, error) => count < 2 && !isStatus(error, 404) });
  const { data: playlists } = useQuery(playlistsQuery);
  const mine = playlists?.find((p) => p.kind === "album" && p.deezer_id === id && p.role === "owner");
  const [chosen, setChosen] = useState<keyof typeof ORDERS | null>(null);
  const add = useAdd(({ playlist_id }) => router.push({ pathname: "/duel/[id]", params: { id: playlist_id } }));
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => scrolled.set(contentOffset.y));
  useEffect(() => releaseSound, []);

  const isRated = album?.tracks.some((row) => row.score !== null) ?? false;
  // My own opinion first: that of everyone only shows by itself to someone who already has one.
  const order = !isRated ? "disc" : (chosen ?? (mine && mine.nb_comparisons > 0 ? "everyone" : "disc"));
  const rows = useMemo(() => (order === "disc" ? [...(album?.tracks ?? [])].sort((a, b) => a.position - b.position) : (album?.tracks ?? [])), [album, order]);

  const name = album?.title ?? title;
  const by = album?.artist ?? artist ?? null;
  const picture = album?.picture_big ?? cover ?? null;
  const isUnknown = isStatus(error, 404);
  if (!name) {
    return <Over>{error ? <Words style={styles.message}>{isUnknown ? "Nobody shows a ranking of this album yet." : error.message}</Words> : <ActivityIndicator color={colors.text} style={styles.message} />}</Over>;
  }
  const people = album && album.nb_people > 0 ? `Ranked by ${plural(album.nb_people, "person", "people")}` : isUnknown || album ? "Not ranked yet: you would be the first" : null;
  return (
    <Over title={name} scrolled={scrolled} titleLeaves={100} buttons={[{ icon: "more", label: "More", choices: [listenOnDeezer({ kind: "album", deezer_id: id })] }]}>
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: top + OVER_HEAD, paddingBottom: FOOT + bottom }}>
        <View style={styles.haze} pointerEvents="none">
          <Haze url={picture} />
          <Fade from={1} to={0.45} />
        </View>
        <TopOf title={name} by={[by, album?.release_date?.slice(0, 4)].filter(Boolean).join(", ")} sleeve={<Cover url={picture} size={COVER} corner={6} />}>
          {people && <Words quiet>{people}</Words>}
        </TopOf>
        {isRated && (
          <View style={styles.halves}>
            <Halves among={ORDERS} value={order} onChange={setChosen} />
          </View>
        )}
        {rows.map((row, i) => (
          <SongRow key={row.track.track_id} row={row} place={order === "disc" ? undefined : row.score === null ? null : i + 1} isMixed={false} isAhead={order === "everyone" && album!.nb_favourites === 1 && i === 0} />
        ))}
        {!album && !error && <ActivityIndicator color={colors.text} style={styles.message} />}
        {error && !isUnknown && <Words style={styles.message}>{error.message}</Words>}
      </Animated.ScrollView>
      <Foot>
        {mine ? (
          <Button title="My ranking" onPress={() => router.push({ pathname: "/ranking/[id]", params: { id: mine.playlist_id } })} />
        ) : (
          <Button title="Rank it" isBusy={add.isPending} onPress={() => add.mutate({ kind: "album", id, title: name })} />
        )}
      </Foot>
    </Over>
  );
}

const styles = StyleSheet.create({
  message: { padding: SIDE, textAlign: "center" },
  haze: { position: "absolute", top: -300, left: 0, right: 0, height: 780 },
  halves: { paddingBottom: 12 },
});
