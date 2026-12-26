import type { Track } from "@choosy/shared/api";
import { playlistsQuery, useAsks, usePlaylist } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { useCallback, useEffect } from "react";
import { Button } from "@/design/button";
import { Foot } from "@/design/foot";
import { Missing } from "@/design/missing";
import { ahead } from "@/device/ahead";
import { AskedLine, useAnswer } from "@/invite/asked";
import { useAdd } from "@/music/bring";
import { Over } from "@/pages/over";
import { useRankingChoices } from "@/ranking/choices";
import { RankingHeader } from "@/ranking/header";
import { RankingPage } from "@/ranking/page";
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
  const choices = useRankingChoices(mine ?? opened, router.back);
  const navigation = useNavigation();
  const rank = (id: number) => {
    const duels = { pathname: "/duel/[id]", params: { id } } as const;
    // Opened from these duels, it goes back to them: the same screens never pile up.
    const isOverThem = navigation.getState()?.routes.some(({ name, params }) => name === "duel/[id]" && Number((params as { id: string }).id) === id);
    if (isOverThem) router.dismissTo(duels);
    else router.push(duels);
  };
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
      picture={opened.picture_med}
      header={
        <>
          <RankingHeader playlist={mine ?? opened} isMine={mine !== undefined} />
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
              <Button title={mine.nb_comparisons > 0 ? "Keep ranking" : "Rank it"} onPress={() => rank(mine.playlist_id)} />
            </Foot>
          )
        ) : (
          <Foot>
            <Button title="Rank it too" isBusy={add.isPending} onPress={() => add.mutate({ kind, id: deezer_id, title })} />
          </Foot>
        )
      }
    />
  );
}
