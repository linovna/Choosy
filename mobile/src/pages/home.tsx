import type { FriendActivity } from "@choosy/shared/api";
import { doses } from "@choosy/shared/doses";
import { FIRST_ALBUMS } from "@choosy/shared/first-albums";
import { forYou } from "@choosy/shared/for-you";
import { albumsToShow, songToShow } from "@choosy/shared/home-today";
import { t } from "@choosy/shared/i18n";
import { useMixes } from "@choosy/shared/mix";
import { begunOf, nextUp } from "@choosy/shared/next-up";
import { clearestQuery, finalQuery, friendActivityQuery, homeTodayQuery, inviteNewsQuery, moreFromArtistQuery, playlistsQuery, toRankQuery, useMe } from "@choosy/shared/queries";
import { recordOf } from "@choosy/shared/ranking";
import { albumOfTheWeek } from "@choosy/shared/weekly-album";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Part } from "@/design/part";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { Answered } from "@/home/answered";
import { Clearest } from "@/home/clearest";
import { FinalDoor } from "@/home/final";
import { FromFriends, newsAmong } from "@/home/from-friends";
import { Loves } from "@/home/loves";
import { MightLike } from "@/home/might-like";
import { Mixes } from "@/home/mixes";
import { ENOUGH_ALBUMS, MoreFrom } from "@/home/more-from";
import { NextDuel } from "@/home/next-duel";
import { Rings } from "@/home/rings";
import { Split } from "@/home/split";
import { TheEnd } from "@/home/the-end";
import { Weekly } from "@/home/weekly";
import { useComing } from "@/music/coming";
import { Page } from "@/pages/page";
import { useIsShown } from "@/pages/pager";
import { useDismiss } from "@/people/put-away";

const MAX_RINGS = 10;

/** What there is to play now, then what has something to say: a part that has nothing is not there. */
export function Home() {
  const router = useRouter();
  const client = useQueryClient();
  const isShown = useIsShown();
  const { data: me } = useMe();
  const isKnown = me !== undefined && !me.is_guest;
  const { data: playlists } = useQuery(playlistsQuery);
  const hasBegun = playlists?.some((p) => p.nb_comparisons > 0) ?? false;
  const { data: found, fetchStatus } = useQuery(toRankQuery);
  const { data: lately = [] } = useQuery({ ...friendActivityQuery, enabled: isKnown });
  const { data: news = [] } = useQuery({ ...inviteNewsQuery, enabled: isKnown });
  const { data: clearest } = useQuery({ ...clearestQuery, enabled: hasBegun });
  const final = useOnceAway(useQuery({ ...finalQuery, enabled: hasBegun }).data, isShown);
  const { data: today } = useQuery({ ...homeTodayQuery(), enabled: isKnown || hasBegun });
  // At the end of the page, and Deezer may be slow to answer: asked after the rest.
  const { data: more } = useQuery({ ...moreFromArtistQuery, enabled: hasBegun && found !== undefined && fetchStatus === "idle" });
  const refresh = () => client.refetchQueries({ type: "active" });

  const album = albumOfTheWeek();
  const ofTheWeek = playlists?.find((p) => p.kind === "album" && p.deezer_id === album.id && p.role === "owner");
  // Read again each time one comes back: a ranking may have had its dose meanwhile.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const begun = useMemo(() => begunOf(playlists ?? [], doses.isResting), [playlists, isShown]);
  // With nothing under way, something that still waits for its first duel.
  const others = [...begun, ...nextUp(playlists ?? [], found?.to_start ?? [], doses.isResting).untouched].find((p) => p !== ofTheWeek && !doses.isResting(p.playlist_id));
  // Until the first record, what was picked waits next to what is begun, and the first duel comes before anything else. The first
  // one picked stays the next one while the others are being added.
  const isNew = playlists !== undefined && !playlists.some((p) => p.role !== "owner" || recordOf(p).record);
  const waiting = isNew ? playlists.filter((p) => p.nb_comparisons === 0 && p.nb_tracks >= 2).sort((a, b) => a.playlist_id - b.playlist_id) : [];
  const coming = useComing();
  const next = isNew ? (begun.find((p) => !doses.isResting(p.playlist_id)) ?? waiting[0]) : others;
  const { isAway, isKnown: knowsAway, dismiss } = useDismiss();
  const split = today?.duel;
  const splitOn = split && playlists?.find((p) => p.playlist_id === split.playlist_id);
  const song = songToShow(today, playlists ?? [], isAway);
  const isSong = ({ kind, deezer_id }: FriendActivity) => kind === song?.kind && deezer_id === song.deezer_id;
  const fromFriends = newsAmong(lately.filter((news) => (news.kind !== "album" || news.deezer_id !== album.id) && !isSong(news)), playlists ?? [], isAway);
  // What is put away leaves its place to another.
  const picks = useMemo(
    () => forYou(playlists ?? [], found?.albums.filter((a) => !isAway("album", a.album_id)) ?? [], FIRST_ALBUMS.filter((a) => !isAway("album", a.id))),
    [playlists, found, isAway],
  );
  // Not twice on the page.
  const isShownAbove = (id: number) => [album.id, song?.kind === "album" && song.deezer_id].includes(id) || fromFriends.some(({ news }) => news.kind === "album" && news.deezer_id === id);
  const liked = picks.filter(({ album_id }) => !isShownAbove(album_id));
  const ofArtist = albumsToShow(more, playlists ?? [], (kind, id) => isAway(kind, id) || isShownAbove(id) || liked.some((a) => a.album_id === id), ENOUGH_ALBUMS);
  const mixes = useMixes();
  const mixed = (isNew && !hasBegun ? undefined : mixes.find(({ kind }) => kind === "classic")?.music) ?? [];
  const hasRings = me !== undefined && playlists !== undefined;
  const duel = next && <NextDuel key={next.playlist_id} playlist={next} isFirst={!hasBegun} />;
  return (
    <Page onRefresh={refresh} end={playlists && TheEnd}>
      {hasRings && <Rings me={me} begun={begun.slice(0, MAX_RINGS)} waiting={waiting.slice(0, MAX_RINGS)} coming={coming} mixed={mixed} />}
      <View style={hasRings ? styles.afterRings : styles.first}>
        {isNew && duel}
        {final && <FinalDoor final={final} />}
        {me && <Answered news={news} me={me} />}
        <Weekly album={album} mine={ofTheWeek} />
      </View>
      {playlists?.length === 0 && (
        <Part title={t("Albums you know by heart")}>
          <View style={styles.start}>
            <Words quiet>{t("Pick some, and find out which song you really prefer.")}</Words>
            <Button title={t("Pick albums")} onPress={() => router.push("/by-heart")} />
          </View>
        </Part>
      )}
      {!isNew && duel}
      <Mixes mixes={mixes} />
      {split && splitOn && <Split duel={split} playlist={splitOn} />}
      {playlists && knowsAway && (
        <>
          {song && <Loves song={song} onPutAway={() => dismiss(song.kind, song.deezer_id)} />}
          <FromFriends lately={fromFriends} onPutAway={({ kind, deezer_id }) => dismiss(kind, deezer_id)} />
          <MightLike picks={liked} onPutAway={({ album_id }) => dismiss("album", album_id)} />
          <MoreFrom artist={more?.artist} albums={ofArtist} onPutAway={(id) => dismiss("album", id)} />
        </>
      )}
      {clearest && <Clearest {...clearest} />}
    </Page>
  );
}

/** The duel of the friends, answered in the page, may open a final above it: it waits until one leaves, or all would jump under the finger. */
function useOnceAway<T>(now: T | undefined, isShown: boolean): T | undefined {
  const [shown, show] = useState(now);
  if (now !== shown && (!isShown || shown === undefined)) show(now);
  return shown;
}

const styles = StyleSheet.create({
  // The heading that follows the rings is closer to them than to what comes before in the page.
  afterRings: { marginTop: -10 },
  first: { marginTop: -34 },
  start: { paddingHorizontal: SIDE, gap: 16 },
});
