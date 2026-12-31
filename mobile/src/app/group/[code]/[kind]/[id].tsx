import type { GroupProposed, GroupRanked, Playlist } from "@choosy/shared/api";
import { useGroupChange } from "@choosy/shared/changes";
import { t } from "@choosy/shared/i18n";
import { groupQuery, useMe } from "@choosy/shared/queries";
import { keyOfGroup, useVersions, versionOfGroup } from "@choosy/shared/versions";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Foot } from "@/design/foot";
import type { Choice } from "@/design/menu";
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
  const change = useGroupChange(code);
  const isIt = (m: { kind: string; deezer_id: number }) => m.kind === kind && m.deezer_id === id;
  const proposed = group?.proposed.find(isIt);
  // Once it is no longer proposed, the page that is open still says what it is about.
  const [last, setLast] = useState<GroupRanked | GroupProposed>();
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
    ...(proposed?.can_remove ? [{ title: t("Stop proposing it"), symbol: "minus.circle", onPress: () => change({ withdraw: { kind, deezer_id: id } }) } satisfies Choice] : []),
  ];
  return (
    <RankingPage
      title={title}
      kind={kind}
      id={id}
      picture={shown.picture_med}
      header={
        <TopOf title={title} by={artist} artist={kind === "album" ? artist : undefined} sleeve={<Cover url={picture} size={COVER} corner={6} />} />
      }
      versions={versions}
      // Before two of them rank it enough, mine or the songs in their order: never an empty page.
      startsOn={group.rankings.some(isIt) ? keyOfGroup(code) : undefined}
      isOfGroup
      choices={choices}
      none={t("Two members have to rank enough of the same songs first")}
      foot={
        <Foot>
          <Button title={mine ? (mine.nb_comparisons > 0 ? t("Keep ranking") : t("Rank it")) : shown.nb_people > 0 ? t("Rank it too") : t("Rank it")} isDuel isBusy={isBusy} onPress={rank} />
        </Foot>
      }
    />
  );
}
