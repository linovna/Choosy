import { t } from "@choosy/shared/i18n";
import { albumQuery, playlistsQuery, useAsks } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo } from "react";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Foot } from "@/design/foot";
import { Missing } from "@/design/missing";
import { AskedLine, useAnswer } from "@/invite/asked";
import { useAdd } from "@/music/bring";
import { Over } from "@/pages/over";
import { COVER, TopOf } from "@/ranking/header";
import { HowMany } from "@/ranking/how-many";
import { RankingPage } from "@/ranking/page";
import { useVersions } from "@choosy/shared/versions";

/** An album I may not have: its songs, and how my friends and everyone rank them, for who wants to see it. */
export default function AlbumByEveryone() {
  const router = useRouter();
  // What the page that led here knows of it: the first time anyone opens an album, its songs take a moment to come from Deezer.
  const { id: albumId, title, artist, cover, people } = useLocalSearchParams<{ id: string; title?: string; artist?: string; cover?: string; people?: string }>();
  const id = Number(albumId);
  const asked = useQuery(albumQuery(id));
  const { data: album } = asked;
  const { data: playlists } = useQuery(playlistsQuery);
  const mine = playlists?.find((p) => p.kind === "album" && p.deezer_id === id && p.role === "owner");
  const music = useMemo(() => ({ kind: "album" as const, deezer_id: id }), [id]);
  const versions = useVersions(music, mine);
  const add = useAdd(({ playlist_id }) => router.push({ pathname: "/duel/[id]", params: { id: playlist_id } }));

  const ask = useAsks()?.received.find((a) => a.kind === "album" && a.deezer_id === id);
  const reply = useAnswer(ask);

  const name = album?.title ?? title;
  const by = album?.artist ?? artist ?? null;
  const picture = album?.picture_big ?? cover ?? null;
  if (!name) {
    return <Over><Missing of={[asked]} /></Over>;
  }
  return (
    <RankingPage
      title={name}
      kind="album"
      id={id}
      picture={picture}
      header={
        <>
          <TopOf title={name} artist={by} by={[by, album?.release_date?.slice(0, 4)].filter(Boolean).join(", ")} sleeve={<Cover url={picture} size={COVER} corner={6} />}>
            {/* Known already by the page that led here: it is there from the first image. */}
            <HowMany people={album?.nb_people ?? mine?.nb_people ?? Number(people ?? 0)} kind="album" />
          </TopOf>
          {ask && <AskedLine ask={ask} />}
        </>
      }
      versions={versions}
      // My own opinion first: that of everyone only shows by itself to someone who already has one.
      startsOn={mine && mine.nb_comparisons > 0 ? "everyone" : undefined}
      choices={[]}
      foot={
        <Foot>
          {reply ? (
            <Button title={reply.title} isBusy={reply.isBusy} onPress={reply.answer} />
          ) : mine ? (
            <Button title={t("My ranking")} onPress={() => router.push({ pathname: "/ranking/[id]", params: { id: mine.playlist_id } })} />
          ) : (
            <Button title={t("Rank it")} isDuel isBusy={add.isPending} onPress={() => add.mutate({ kind: "album", id, title: name })} />
          )}
        </Foot>
      }
    />
  );
}
