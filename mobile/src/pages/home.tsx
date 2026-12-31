import type { FriendActivity } from "@choosy/shared/api";
import { doses } from "@choosy/shared/doses";
import { FIRST_ALBUMS } from "@choosy/shared/first-albums";
import { forYou } from "@choosy/shared/for-you";
import { albumsToShow, songToShow } from "@choosy/shared/home-today";
import { useHomeMemory, wasHeard } from "@choosy/shared/home-memory";
import { useHomeNews } from "@choosy/shared/home-news";
import { homeOrder, homeOrderSoFar, idleDaysOf, type HomePart } from "@choosy/shared/home-order";
import { t } from "@choosy/shared/i18n";
import { useMixes } from "@choosy/shared/mix";
import { begunOf, nextUp } from "@choosy/shared/next-up";
import { clearestQuery, dailyQuery, finalQuery, friendActivityQuery, homeTodayQuery, moreFromArtistQuery, playlistsQuery, toRankQuery, useMe } from "@choosy/shared/queries";
import { recordOf } from "@choosy/shared/ranking";
import { useWeeklyAlbum } from "@choosy/shared/weekly-album";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Fragment, useMemo, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useDailyCount } from "@/daily/count";
import { DailyLine } from "@/daily/line";
import { Button } from "@/design/button";
import { Part, PartToCome } from "@/design/part";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { Clearest } from "@/home/clearest";
import { DaySong } from "@/home/day-song";
import { FinalDoor } from "@/home/final";
import { FromFriends, newsAmong } from "@/home/from-friends";
import { LivingGroup } from "@/home/living-group";
import { Loves } from "@/home/loves";
import { ENOUGH_PICKS, MightLike } from "@/home/might-like";
import { Mixes } from "@/home/mixes";
import { ENOUGH_ALBUMS, MoreFrom } from "@/home/more-from";
import { News } from "@/home/news";
import { NextDuel, NextDuelToCome } from "@/home/next-duel";
import { Rings } from "@/home/rings";
import { Split } from "@/home/split";
import { TheEnd } from "@/home/the-end";
import { Weekly, WeeklyToCome } from "@/home/weekly";
import { useComing } from "@/music/coming";
import { Page } from "@/pages/page";
import { useIsShown } from "@/pages/pager";
import { useDismiss } from "@/people/put-away";

/** Of what is begun, then as many to start. */
const MAX_RINGS = 10;

/** What there is to play now, always at the same place, then what is the most useful at the moment: `home-order.ts`. */
export function Home() {
  const router = useRouter();
  const client = useQueryClient();
  const isShown = useIsShown();
  const { data: me } = useMe();
  const isKnown = me !== undefined && !me.is_guest;
  const { data: playlists } = useQuery(playlistsQuery);
  const hasBegun = playlists?.some((p) => p.nb_comparisons > 0) ?? false;
  const { data: found, fetchStatus, isLoading: isFinding } = useQuery(toRankQuery);
  const { data: lately = [], isLoading: isAsking } = useQuery({ ...friendActivityQuery, enabled: isKnown });
  const { data: clearest, isLoading: isComparing } = useQuery({ ...clearestQuery, enabled: hasBegun });
  const final = useOnceAway(useQuery({ ...finalQuery, enabled: hasBegun }).data, isShown);
  const { data: today, isLoading: isChoosing } = useQuery({ ...homeTodayQuery(), enabled: isKnown || hasBegun });
  // At the end of the page, and Deezer may be slow to answer: asked after the rest.
  const { data: more } = useQuery({ ...moreFromArtistQuery, enabled: hasBegun && found !== undefined && fetchStatus === "idle" });
  // Nothing of it before the first duel, which has to be understood first.
  const { data: daily } = useQuery({ ...dailyQuery(), enabled: hasBegun });
  useDailyCount();
  const { news, opened } = useHomeNews(isShown);
  const memory = useHomeMemory(me?.user_id ?? 0);

  const { album, isPending: isWeekUnknown } = useWeeklyAlbum();
  const ofTheWeek = playlists?.find((p) => p.kind === "album" && p.deezer_id === album?.deezer_id && p.role === "owner");
  // Read again each time one comes back: a ranking may have had its dose meanwhile.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const begun = useMemo(() => begunOf(playlists ?? [], doses.isResting), [playlists, isShown]);
  // With nothing under way, something that still waits for its first duel.
  const untouched = nextUp(playlists ?? [], found?.to_start ?? [], doses.isResting).untouched;
  const others = [...begun, ...untouched].find((p) => p !== ofTheWeek && !doses.isResting(p.playlist_id));
  // Until the first record, the first duel comes before anything else, and what was picked waits in the order of the touches. The first
  // one picked stays the next one while the others are being added.
  const isNew = playlists !== undefined && !playlists.some((p) => p.role !== "owner" || recordOf(p).record);
  const waiting = isNew ? [...untouched].sort((a, b) => a.playlist_id - b.playlist_id) : untouched;
  const coming = useComing();
  const next = isNew ? (begun.find((p) => !doses.isResting(p.playlist_id)) ?? waiting[0]) : others;
  const { isAway, isKnown: knowsAway, dismiss } = useDismiss();
  const split = today?.duel;
  const splitOn = split && playlists?.find((p) => p.playlist_id === split.playlist_id);
  const [order, setOrder] = useState<HomePart[]>();
  const [isRead, setRead] = useState(false);
  if (isRead && !isShown) setRead(false);
  const ofFriends = lately.filter((news) => news.kind !== "album" || news.deezer_id !== album?.deezer_id);
  const loved = songToShow(today, playlists ?? [], isAway);
  // Not twice on the page: the news of my friends give way to their song, unless it comes once they are being read.
  const isTold = isRead && order?.includes("friends") && !order.includes("loves") && newsAmong(ofFriends, playlists ?? [], isAway).some(({ news }) => news.kind === loved?.kind && news.deezer_id === loved.deezer_id);
  const song = isTold ? null : loved;
  const isSong = ({ kind, deezer_id }: FriendActivity) => kind === song?.kind && deezer_id === song.deezer_id;
  const fromFriends = newsAmong(ofFriends.filter((news) => !isSong(news)), playlists ?? [], isAway);
  // What is put away leaves its place to another.
  const picks = useMemo(
    () => forYou(playlists ?? [], found?.albums.filter((a) => !isAway("album", a.album_id)) ?? [], FIRST_ALBUMS.filter((a) => !isAway("album", a.id))),
    [playlists, found, isAway],
  );
  // Not twice on the page.
  const isShownAbove = (id: number) => [album?.deezer_id, song?.kind === "album" && song.deezer_id].includes(id) || fromFriends.some(({ news }) => news.kind === "album" && news.deezer_id === id);
  const liked = picks.filter(({ album_id }) => !isShownAbove(album_id));
  const ofArtist = albumsToShow(more, playlists ?? [], (kind, id) => isAway(kind, id) || isShownAbove(id) || liked.some((a) => a.album_id === id), ENOUGH_ALBUMS);
  const mixes = useMixes();
  const mixed = (isNew && !hasBegun ? undefined : mixes.find(({ kind }) => kind === "classic")?.music) ?? [];
  const hasRings = me !== undefined && playlists !== undefined;
  const duel = next && <NextDuel key={next.playlist_id} playlist={next} isFirst={!hasBegun} />;

  const parts: Record<HomePart, ReactNode> = {
    split: split && splitOn && <Split duel={split} playlist={splitOn} />,
    loves: song && <Loves song={song} onPutAway={() => dismiss(song.kind, song.deezer_id)} />,
    mixes: <Mixes mixes={mixes} />,
    friends: <FromFriends lately={fromFriends} onPutAway={({ kind, deezer_id }) => dismiss(kind, deezer_id)} />,
    day: today?.day_song && <DaySong song={today.day_song} />,
    group: today?.group && <LivingGroup group={today.group} />,
    artist: more && ofArtist.length > 0 && <MoreFrom artist={more.artist} albums={ofArtist} onPutAway={(id) => dismiss("album", id)} />,
    like: <MightLike picks={liked} onPutAway={({ album_id }) => dismiss("album", album_id)} />,
    clearest: clearest && <Clearest {...clearest} />,
  };
  // Each part is there as soon as its own answer is. The albums that I might like wait for all that they must not repeat.
  const isComplete = playlists !== undefined && me !== undefined && knowsAway && !isFinding && !isAsking && !isComparing && !isChoosing;
  const wanted =
    playlists &&
    (isComplete ? homeOrder : homeOrderSoFar)(
      {
        split: !split || !splitOn ? undefined : { isVoted: split.chosen !== null },
        loves: song && knowsAway ? { isHeard: wasHeard(memory, song.track.track_id) } : undefined,
        mixes: mixes.length > 0 ? {} : undefined,
        friends: knowsAway && fromFriends.length > 0 ? { nb: fromFriends.length } : undefined,
        day: today?.day_song ? { isHeard: wasHeard(memory, today.day_song.track.track_id) } : undefined,
        group: today?.group ?? undefined,
        artist: isComplete && ofArtist.length > 0 ? {} : undefined,
        like: isComplete && liked.length >= ENOUGH_PICKS ? {} : undefined,
        clearest: clearest ?? undefined,
        idleDays: idleDaysOf(playlists),
        isWeekDone: ofTheWeek !== undefined && recordOf(ofTheWeek).record !== undefined,
      },
      // At the top of the page, one does not see these parts yet: each takes its best place. Once one goes down, nothing moves until
      // one leaves the page, or pulls it: what comes then goes under the rest.
      isRead ? order : undefined,
    );
  if (wanted && wanted.join() !== order?.join()) setOrder(wanted);
  const refresh = async () => {
    await client.refetchQueries({ type: "active" });
    setRead(false);
  };
  return (
    <Page onRefresh={refresh} onMoved={() => setRead(true)} end={playlists && TheEnd}>
      {hasRings && <Rings begun={begun.slice(0, MAX_RINGS)} waiting={waiting.slice(0, MAX_RINGS)} coming={coming} mixed={mixed} />}
      <View style={hasRings ? styles.afterRings : styles.first}>
        {news && <News news={news} onOpen={opened} />}
        {daily && hasBegun && <DailyLine daily={daily} isUnderNews={news !== undefined} />}
        {isNew && (duel ?? (coming[0] && <NextDuelToCome cover={coming[0].cover} />))}
        {final && <FinalDoor final={final} />}
        {album ? <Weekly album={album} mine={ofTheWeek} /> : isWeekUnknown && <WeeklyToCome />}
      </View>
      {playlists?.length === 0 && coming.length === 0 && (
        <Part title={t("Albums you know by heart")}>
          <View style={styles.start}>
            <Words quiet>{t("Pick some, and find out which song you really prefer.")}</Words>
            <Button title={t("Pick albums")} onPress={() => router.push("/by-heart")} />
          </View>
        </Part>
      )}
      {!isNew && duel}
      {order?.map((part) => (
        <Fragment key={part}>{parts[part]}</Fragment>
      ))}
      {!isComplete && <PartToCome />}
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
