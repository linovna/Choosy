import type { Playlist } from "@choosy/shared/api";
import { groupQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
import { keyOfGroup, useVersions, versionOfGroup } from "@choosy/shared/versions";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo } from "react";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Foot } from "@/design/foot";
import { Missing } from "@/design/missing";
import { inviteTo } from "@/groups/links";
import { useAdd } from "@/music/bring";
import { Over } from "@/pages/over";
import { DeezerPill } from "@/ranking/deezer-pill";
import { COVER, TopOf } from "@/ranking/header";
import { RankingPage } from "@/ranking/page";

/** What a group makes of an album or of a playlist, next to the other rankings of it. */
export default function GroupRanking() {
  const { code, kind, id: asked } = useLocalSearchParams<{ code: string; kind: Playlist["kind"]; id: string }>();
  const id = Number(asked);
  const router = useRouter();
  const { data: me } = useMe();
  const { data: playlists } = useQuery(playlistsQuery);
  const known = useQuery(groupQuery(code));
  const group = known.data;
  const mine = playlists?.find((p) => p.kind === kind && p.deezer_id === id && p.role === "owner");
  const music = useMemo(() => ({ kind, deezer_id: id }), [kind, id]);
  const all = useVersions(music, mine);
  // Someone who only looks at the group, or before two of them rank it enough.
  const versions = useMemo(() => (!group || !me || all.some((v) => v.key === keyOfGroup(code)) ? all : [...all, versionOfGroup(group, music, me.user_id)]), [all, group, me, music, code]);
  const duels = (playlistId: number) => router.push({ pathname: "/duel/[id]", params: { id: playlistId } });
  const add = useAdd(({ playlist_id }) => duels(playlist_id));
  const shown = group && (group.music ?? group.rankings.find((m) => m.kind === kind && m.deezer_id === id));
  if (!group || !shown || !me) return <Over><Missing of={[known]} message="This group is gone. It ended, or the link is wrong." none="The group does not rank this any more" /></Over>;
  const { title, artist } = shown;
  const picture = shown.picture_big ?? shown.picture_med;
  return (
    <RankingPage
      title={title}
      kind={kind}
      picture={shown.picture_med}
      header={
        <TopOf title={title} by={artist} sleeve={<Cover url={picture} size={COVER} corner={6} />}>
          <DeezerPill kind={kind} id={id} />
        </TopOf>
      }
      versions={versions}
      startsOn={keyOfGroup(code)}
      isOfGroup
      choices={group.role && !group.is_full ? [{ title: "Invite with a link", symbol: "person.badge.plus", onPress: () => void inviteTo(group) }] : []}
      none="Two members have to rank enough of the same songs first"
      foot={
        <Foot>
          {mine ? <Button title={mine.nb_comparisons > 0 ? "Keep ranking" : "Rank it"} onPress={() => duels(mine.playlist_id)} /> : <Button title="Rank it too" isBusy={add.isPending} onPress={() => add.mutate({ kind, id, title })} />}
        </Foot>
      }
    />
  );
}
