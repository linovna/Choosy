import { isStatus } from "@choosy/shared/account";
import { plural } from "@choosy/shared/format";
import { albumQuery, playlistsQuery, useAsks, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo } from "react";
import { Pressable, StyleSheet } from "react-native";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Foot } from "@/design/foot";
import { Icon } from "@/design/icon";
import { Missing } from "@/design/missing";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { AskedLine, useAnswer } from "@/invite/asked";
import { useAdd } from "@/music/bring";
import { Over } from "@/pages/over";
import { DeezerPill } from "@/ranking/deezer-pill";
import { COVER, TopOf } from "@/ranking/header";
import { RankingPage } from "@/ranking/page";
import { useVersions } from "@choosy/shared/versions";

/** An album I may not have: its songs, and how my friends and everyone rank them, for who wants to see it. */
export default function AlbumByEveryone() {
  const router = useRouter();
  // What the search knows of it: an album that nobody ranks here is nowhere else yet.
  const { id: albumId, title, artist, cover } = useLocalSearchParams<{ id: string; title?: string; artist?: string; cover?: string }>();
  const id = Number(albumId);
  const asked = useQuery({ ...albumQuery(id), retry: (count, error) => count < 2 && !isStatus(error, 404) });
  const { data: album, error } = asked;
  const { data: playlists } = useQuery(playlistsQuery);
  const { data: me } = useMe();
  const mine = playlists?.find((p) => p.kind === "album" && p.deezer_id === id && p.role === "owner");
  const music = useMemo(() => ({ kind: "album" as const, deezer_id: id }), [id]);
  const versions = useVersions(music, mine);
  const add = useAdd(({ playlist_id }) => router.push({ pathname: "/duel/[id]", params: { id: playlist_id } }));

  const ask = useAsks()?.received.find((a) => a.kind === "album" && a.deezer_id === id);
  const reply = useAnswer(ask);

  const name = album?.title ?? title;
  const by = album?.artist ?? artist ?? null;
  const picture = album?.picture_big ?? cover ?? null;
  const isUnknown = isStatus(error, 404);
  if (!name) {
    return <Over><Missing of={[asked]} message="Nobody shows a ranking of this album yet." /></Over>;
  }
  const people = album && album.nb_people > 0 ? `Ranked by ${plural(album.nb_people, "person", "people")}` : isUnknown || album ? "Not ranked yet: you would be the first" : null;
  // A guest has no page, and sees those of nobody.
  const canSeeWho = me?.is_guest === false && (album?.nb_people ?? 0) > 0;
  return (
    <RankingPage
      title={name}
      kind="album"
      picture={picture}
      header={
        <>
          <TopOf title={name} by={[by, album?.release_date?.slice(0, 4)].filter(Boolean).join(", ")} sleeve={<Cover url={picture} size={COVER} corner={6} />}>
            {people &&
              (canSeeWho ? (
                <Pressable accessibilityRole="button" accessibilityHint="Says who" hitSlop={8} onPress={() => router.push({ pathname: "/album/[id]/people", params: { id } })} style={({ pressed }) => [styles.who, pressed && styles.pressed]}>
                  <Words quiet style={styles.shrinks}>{people}</Words>
                  <Icon name="next" size={16} color={colors.quiet} />
                </Pressable>
              ) : (
                <Words quiet>{people}</Words>
              ))}
            <DeezerPill kind="album" id={id} />
          </TopOf>
          {ask && <AskedLine ask={ask} />}
        </>
      }
      versions={versions}
      // My own opinion first: that of everyone only shows by itself to someone who already has one.
      startsOn={mine && mine.nb_comparisons > 0 ? "everyone" : undefined}
      choices={[]}
      none={isUnknown ? "Its songs come with the first duel" : undefined}
      foot={
        <Foot>
          {reply ? (
            <Button title={reply.title} isBusy={reply.isBusy} onPress={reply.answer} />
          ) : mine ? (
            <Button title="My ranking" onPress={() => router.push({ pathname: "/ranking/[id]", params: { id: mine.playlist_id } })} />
          ) : (
            <Button title="Rank it" isBusy={add.isPending} onPress={() => add.mutate({ kind: "album", id, title: name })} />
          )}
        </Foot>
      }
    />
  );
}

const styles = StyleSheet.create({
  who: { flexDirection: "row", alignItems: "center", gap: 2 },
  shrinks: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
});
