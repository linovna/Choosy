import type { Track } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { playlistsQuery, useAsks, usePlaylist } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect } from "react";
import { Button } from "@/design/button";
import { Foot } from "@/design/foot";
import type { Choice } from "@/design/menu";
import { Missing } from "@/design/missing";
import { ahead } from "@/device/ahead";
import { AskedLine, useAnswer } from "@/invite/asked";
import { useAdd } from "@/music/bring";
import { goBack } from "@/pages/go-home";
import { Over } from "@/pages/over";
import { useRankingChoices } from "@/ranking/choices";
import { RankingHeader } from "@/ranking/header";
import { RankingPage } from "@/ranking/page";
import { Sketch } from "@/ranking/sketch";
import { keyOf, useVersions } from "@choosy/shared/versions";

/** Once the page has arrived, in ms: making covers ready would hold it on its way. */
const ARRIVED = 700;

/** A ranking of mine, or that of someone else, which opens next to mine when I have one. `with`: someone who ranks it too. */
export default function Ranking() {
  const params = useLocalSearchParams<{ id: string; with?: string }>();
  const router = useRouter();
  const asked = usePlaylist(Number(params.id));
  const opened = asked.data;
  const { data: playlists } = useQuery(playlistsQuery);
  const isMine = opened !== undefined && opened.role !== "viewer";
  const mine = isMine ? opened : playlists?.find((p) => p.kind === opened?.kind && p.deezer_id === opened.deezer_id && p.role === "owner");
  const theirs = isMine ? undefined : opened;
  const versions = useVersions(opened, mine, theirs);
  const [first, ...others] = useRankingChoices(mine ?? opened, () => goBack(router));
  const leaves: Choice[] = mine && mine.nb_comparisons > 0 ? [{ title: t("Make a playlist of it"), detail: t("On Deezer, in my order"), symbol: "square.and.arrow.up", onPress: () => router.push({ pathname: "/ranking/[id]/export", params: { id: mine.playlist_id } }) }] : [];
  const choices = first ? [first, ...leaves, ...others] : [];
  const rank = (id: number) => router.push({ pathname: "/duel/[id]", params: { id } });
  const add = useAdd(({ playlist_id }) => rank(playlist_id));
  const ask = useAsks()?.received.find((a) => a.kind === opened?.kind && a.deezer_id === opened.deezer_id);
  const reply = useAnswer(ask);

  // Its duels are one touch away: the first one is there before it.
  const nextDuels = mine && mine.nb_tracks > 1 && mine.nb_comparisons > 0 ? mine.playlist_id : undefined;
  useEffect(() => {
    if (nextDuels === undefined) return;
    const timer = setTimeout(() => ahead.duel(nextDuels), ARRIVED);
    return () => clearTimeout(timer);
  }, [nextDuels]);

  const id = mine?.playlist_id;
  // The same from one drawing to the next: the lines are then drawn once.
  const onMore = useCallback(({ track }: { track: Pick<Track, "track_id"> }) => router.push({ pathname: "/ranking/[id]/song", params: { id: id!, track: track.track_id } }), [router, id]);

  if (!opened) {
    return <Over><Missing of={[asked]} /></Over>;
  }
  const { kind, deezer_id, title } = opened;
  return (
    <RankingPage
      title={title}
      kind={kind}
      id={deezer_id}
      picture={opened.picture_med}
      header={
        <>
          <RankingHeader playlist={mine ?? opened} isMine={mine !== undefined} />
          {mine && <Sketch playlist={mine} />}
          {ask && <AskedLine ask={ask} />}
        </>
      }
      versions={versions}
      startsOn={theirs ? keyOf(theirs.owner.user_id) : params.with ? keyOf(Number(params.with)) : undefined}
      choices={choices}
      onMore={id === undefined ? undefined : onMore}
      onInvite={id === undefined ? undefined : () => router.push({ pathname: "/ranking/[id]/invite", params: { id } })}
      foot={
        reply ? (
          <Foot>
            <Button title={reply.title} isBusy={reply.isBusy} onPress={reply.answer} />
          </Foot>
        ) : mine ? (
          mine.nb_tracks > 1 && (
            <Foot>
              <Button title={t(mine.nb_comparisons > 0 ? "Keep ranking" : "Rank it")} isDuel onPress={() => rank(mine.playlist_id)} />
            </Foot>
          )
        ) : (
          <Foot>
            <Button title={t("Rank it too")} isDuel isBusy={add.isPending} onPress={() => add.mutate({ kind, id: deezer_id, title })} />
          </Foot>
        )
      }
    />
  );
}
