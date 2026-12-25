import { isStatus } from "@choosy/shared/account";
import { plural } from "@choosy/shared/format";
import { albumQuery, playlistsQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo } from "react";
import { ActivityIndicator, StyleSheet } from "react-native";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Foot } from "@/design/foot";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useAdd } from "@/music/bring";
import { Over } from "@/pages/over";
import { listenOnDeezer } from "@/ranking/choices";
import { COVER, TopOf } from "@/ranking/header";
import { RankingPage } from "@/ranking/page";
import { useVersions } from "@/ranking/versions";

/** An album I may not have: its songs, and how my friends and everyone rank them, for who wants to see it. */
export default function AlbumByEveryone() {
  const router = useRouter();
  // What the search knows of it: an album that nobody ranks here is nowhere else yet.
  const { id: albumId, title, artist, cover } = useLocalSearchParams<{ id: string; title?: string; artist?: string; cover?: string }>();
  const id = Number(albumId);
  const { data: album, error } = useQuery({ ...albumQuery(id), retry: (count, error) => count < 2 && !isStatus(error, 404) });
  const { data: playlists } = useQuery(playlistsQuery);
  const mine = playlists?.find((p) => p.kind === "album" && p.deezer_id === id && p.role === "owner");
  const music = useMemo(() => ({ kind: "album" as const, deezer_id: id }), [id]);
  const versions = useVersions(music, mine);
  const add = useAdd(({ playlist_id }) => router.push({ pathname: "/duel/[id]", params: { id: playlist_id } }));

  const name = album?.title ?? title;
  const by = album?.artist ?? artist ?? null;
  const picture = album?.picture_big ?? cover ?? null;
  const isUnknown = isStatus(error, 404);
  if (!name) {
    return <Over>{error ? <Words style={styles.message}>{isUnknown ? "Nobody shows a ranking of this album yet." : error.message}</Words> : <ActivityIndicator color={colors.text} style={styles.message} />}</Over>;
  }
  const people = album && album.nb_people > 0 ? `Ranked by ${plural(album.nb_people, "person", "people")}` : isUnknown || album ? "Not ranked yet: you would be the first" : null;
  return (
    <RankingPage
      title={name}
      kind="album"
      picture={picture}
      header={
        <TopOf title={name} by={[by, album?.release_date?.slice(0, 4)].filter(Boolean).join(", ")} sleeve={<Cover url={picture} size={COVER} corner={6} />}>
          {people && <Words quiet>{people}</Words>}
        </TopOf>
      }
      versions={versions}
      // My own opinion first: that of everyone only shows by itself to someone who already has one.
      startsOn={mine && mine.nb_comparisons > 0 ? "everyone" : undefined}
      choices={[listenOnDeezer({ kind: "album", deezer_id: id })]}
      none={isUnknown ? "Its songs come with the first duel" : undefined}
      foot={
        <Foot>
          {mine ? (
            <Button title="My ranking" onPress={() => router.push({ pathname: "/ranking/[id]", params: { id: mine.playlist_id } })} />
          ) : (
            <Button title="Rank it" isBusy={add.isPending} onPress={() => add.mutate({ kind: "album", id, title: name })} />
          )}
        </Foot>
      }
    />
  );
}

const styles = StyleSheet.create({ message: { padding: SIDE, textAlign: "center" } });
