import { api, type GroupMusic, type Playlist } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { groupQuery, useGroupMutation, useMe } from "@choosy/shared/queries";
import { keyOfGroup, useVersions, versionOfGroup } from "@choosy/shared/versions";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Foot } from "@/design/foot";
import type { Choice } from "@/design/menu";
import { say } from "@/design/message";
import { Missing } from "@/design/missing";
import { useInviteTo } from "@/groups/links";
import { useRankIt } from "@/music/rank-it";
import { Over } from "@/pages/over";
import { COVER, TopOf } from "@/ranking/header";
import { RankingPage } from "@/ranking/page";

/** What a group makes of an album or of a playlist, next to the other rankings of it. */
export default function GroupRanking() {
  const { code, kind, id: asked } = useLocalSearchParams<{ code: string; kind: Playlist["kind"]; id: string }>();
  const id = Number(asked);
  const { data: me } = useMe();
  const known = useQuery(groupQuery(code));
  const group = known.data;
  const invite = useInviteTo(group);
  const withdraw = useGroupMutation(() => api.withdrawFromGroup(code, kind, id));
  const isIt = (m: { kind: string; deezer_id: number }) => m.kind === kind && m.deezer_id === id;
  const proposed = group?.proposed.find(isIt);
  // Once it is no longer proposed, the page that is open still says what it is about.
  const [last, setLast] = useState<GroupMusic>();
  const shown = group?.rankings.find(isIt) ?? proposed ?? last;
  if (shown && shown !== last) setLast(shown);
  const { mine, rank, isBusy } = useRankIt({ kind, deezer_id: id, title: shown?.title ?? "" });
  const music = useMemo(() => ({ kind, deezer_id: id }), [kind, id]);
  const all = useVersions(music, mine);
  // Someone who only looks at the group, or before two of them rank it enough.
  const versions = useMemo(() => (!group || !me || all.some((v) => v.key === keyOfGroup(code)) ? all : [...all, versionOfGroup(group, music, me.user_id)]), [all, group, me, music, code]);
  if (!group || !shown || !me) return <Over><Missing of={[known]} message={t("This group is gone. It ended, or the link is wrong.")} none={t("The group does not rank this any more")} /></Over>;
  const { title, artist } = shown;
  const picture = shown.picture_big ?? shown.picture_med;
  const choices: Choice[] = [
    ...(group.role && !group.is_full ? [{ title: t("Invite"), symbol: "person.badge.plus", onPress: invite } satisfies Choice] : []),
    ...(proposed?.can_remove ? [{ title: t("Stop proposing it"), symbol: "minus.circle", onPress: () => withdraw.mutate(undefined, { onError: ({ message }) => say(message) }) } satisfies Choice] : []),
  ];
  return (
    <RankingPage
      title={title}
      kind={kind}
      id={id}
      picture={shown.picture_med}
      header={
        <TopOf title={title} by={artist} sleeve={<Cover url={picture} size={COVER} corner={6} />} />
      }
      versions={versions}
      startsOn={keyOfGroup(code)}
      isOfGroup
      choices={choices}
      none={t("Two members have to rank enough of the same songs first")}
      foot={
        <Foot>
          <Button title={!mine ? t("Rank it too") : mine.nb_comparisons > 0 ? t("Keep ranking") : t("Rank it")} isDuel isBusy={isBusy} onPress={rank} />
        </Foot>
      }
    />
  );
}
