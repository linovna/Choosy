import type { Playlist } from "@choosy/shared/api";
import { normalize, nth, plural } from "@choosy/shared/format";
import { phrase, t } from "@choosy/shared/i18n";
import { groupRankingQuery, historyQuery } from "@choosy/shared/queries";
import { orderAt } from "@choosy/shared/rating-history";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, LinearTransition, useAnimatedRef, useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useInRoom } from "@/design/room";
import { Fade } from "@/design/fade";
import { FOOT } from "@/design/foot";
import { middleOf, type GlassButton } from "@/design/glass";
import { Halves } from "@/design/halves";
import { Haze } from "@/design/haze";
import { Icon } from "@/design/icon";
import { Menu, type Choice } from "@/design/menu";
import { Seek } from "@/design/seek";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { useNumbers } from "@/device/numbers";
import { useSound, usePlayingTrackId } from "@/device/player";
import { useForget } from "@/pages/forget";
import { useNextSongs } from "@/ranking/next-songs";
import { Over, OVER_HEAD, OVER_SIDE } from "@/pages/over";
import { WithBubbles } from "@/ranking/bubble";
import { ListenBubble, listenTo } from "@/ranking/listen";
import { FIVE, OverTime } from "@/ranking/over-time";
import { SongRow } from "@/ranking/song-row";
import { TrackByTrack } from "@/ranking/track-by-track";
import { historyOf, placesOf, ratingOf, useSongs, type Song, type Version } from "@choosy/shared/versions";
import { FacesRow } from "@/ranking/whose";

const CHARTS = { time: phrase("Over time"), tracks: phrase("Track by track") };
type Chart = keyof typeof CHARTS;

interface RankingPageProps {
  title: string;
  kind: Playlist["kind"];
  /** On Deezer. */
  id: number;
  picture: string | null;
  header: ReactNode;
  /** From `useVersions`. */
  versions: Version[];
  /** The one it opens on, once it is known. Mine without it. */
  startsOn?: Version["key"];
  choices: Choice[];
  /** On a song of mine or of ours. */
  onMore?: (row: Pick<Song, "track">) => void;
  onInvite?: () => void;
  /** The page of a group: no need of a way to it. */
  isOfGroup?: boolean;
  /** Instead of the reason why there is no song. */
  none?: string;
  foot: ReactNode;
}

/** The songs of an album or of a playlist, as I rank them, as we do, as a friend or everyone does. */
export function RankingPage({ title, kind, id, picture, header, versions, startsOn = "me", choices, onMore, onInvite, isOfGroup = false, none, foot }: RankingPageProps) {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const inRoom = useInRoom();
  const [asked, setAsked] = useState<Version["key"]>(startsOn);
  // Mine until the one asked for is there, unless it is only the songs in their order: those may have to come from Deezer.
  const [shown, setShown] = useState<Version["key"]>(() => (versions.find((v) => v.key === "me")?.isUnranked ? startsOn : "me"));
  /** What to compare with. Undefined: the usual one. Null: nothing. It stays from one face to the next. */
  const [against, setAgainst] = useState<Version["key"] | null>();
  const [isCharted, setCharted] = useState(false);
  const [chosen, setChosen] = useState<Chart>("time");
  /** What was touched on the chart, and stays: a moment, or the place of a song on the album. */
  const [stop, setStop] = useState<number | null>(null);
  const [search, setSearch] = useState<string | null>(null);
  const [headingAt, setHeadingAt] = useState(0);
  const heardId = usePlayingTrackId();
  const hasNumbers = useNumbers();
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => scrolled.set(contentOffset.y));
  const list = useAnimatedRef<Animated.FlatList<Song>>();
  useSound();
  useForget(() => {
    setSearch(null);
    setStop(null);
  });

  // A ranking still to discover is not shown here.
  const open = versions.filter((v) => v.toReveal === undefined);
  const mine = versions.find((v) => v.key === "me");
  const next = open.find((v) => v.key === asked) ?? mine;
  const version = open.find((v) => v.key === shown) ?? mine;
  const { data: nextSongs, error: nextError } = useSongs(next);
  const { data: songs, error } = useSongs(version);
  const { data: mySongs } = useSongs(mine?.isUnranked ? undefined : mine);
  // The songs stay until those asked for are there: then they move to their new place.
  if (next && next.key !== shown && nextSongs) {
    setShown(next.key);
    setStop(null);
  }

  const rivals = version?.isUnranked ? [] : open.filter((v) => !v.isUnranked && v.key !== version?.key);
  const usual = version?.key === "me" ? undefined : rivals.find((v) => v.key === "me");
  const rival = against === null ? undefined : (rivals.find((v) => v.key === against) ?? usual);
  const { data: rivalSongs } = useSongs(rival);
  const rivalPlaces = useMemo(() => rivalSongs && placesOf(rivalSongs), [rivalSongs]);

  const { ranked, waiting, places, disc } = useMemo(() => {
    const all = songs ?? [];
    return {
      ranked: all.filter((t) => t.matches_played > 0),
      waiting: all.filter((t) => t.matches_played === 0),
      places: placesOf(all),
      disc: [...all].sort((a, b) => a.position - b.position),
    };
  }, [songs]);
  const isRanked = ranked.length > 0;

  const past = version && historyOf(version);
  const { data: history } = useQuery({ ...(past ?? historyQuery(0)), enabled: past !== undefined && isCharted } as ReturnType<typeof historyQuery>);
  const hasTime = past !== undefined;
  // After more duels, the same place on the chart is another moment. And a song that starts is the one to look at.
  const played = history?.duels.at(-1);
  const [stoppedAt, setStoppedAt] = useState({ played, heardId });
  if (stoppedAt.played !== played || stoppedAt.heardId !== heardId) {
    setStoppedAt({ played, heardId });
    if (stoppedAt.played !== played || chosen === "tracks") setStop(null);
  }
  // Track by track: an album whose songs all have a place.
  const hasTracks = kind === "album" && waiting.length === 0 && ranked.length > 1;
  const chart = !isCharted ? null : hasTracks && (chosen === "tracks" || !hasTime) ? "tracks" : hasTime ? "time" : null;

  /** Before today: the end of the chart is the ranking as it is. */
  const isAtMoment = chart === "time" && stop !== null && history !== undefined && stop < history.duels.length - 1;
  const lines = useMemo<Song[]>(() => {
    if (search?.trim()) {
      const needle = normalize(search);
      return [...ranked, ...waiting].filter(({ track }) => normalize(`${track.title} ${track.artist}`).includes(needle));
    }
    if (chart === "tracks") return disc;
    if (isAtMoment) return orderAt([...ranked, ...waiting], history!.ratings, stop!);
    return [...ranked, ...waiting];
  }, [search, chart, disc, ranked, waiting, stop, history, isAtMoment]);
  useNextSongs(lines);
  const isInOrder = !search?.trim() && chart !== "tracks";

  // One vibration when the first songs change, not at each duel: there may be hundreds.
  const leaders = isAtMoment ? lines.slice(0, 5).map((l) => l.track.track_id).join() : null;
  useEffect(() => {
    if (leaders !== null) feel.touch();
  }, [leaders]);
  const onStop = useCallback((at: number) => setStop(at), []);
  const onToday = useCallback(() => {
    feel.touch();
    setStop(null);
  }, []);
  const onSong = useCallback((at: number) => {
    feel.touch();
    setStop(at);
  }, []);
  const colorOf = useMemo(() => new Map(chart === "time" ? ranked.slice(0, FIVE.length).map((t, i) => [t.track.track_id, FIVE[i]!]) : []), [chart, ranked]);
  const isTheirs = version !== undefined && version.key !== "me" && version.key !== "us";
  const heights = useMemo(() => {
    const own = new Map(isTheirs ? mySongs?.filter((t) => t.matches_played > 0).map((t) => [t.track.track_id, t.elo_rating]) : []);
    return disc.map((t) => ({ id: t.track.track_id, rating: t.elo_rating, mine: own.get(t.track.track_id) }));
  }, [disc, mySongs, isTheirs]);

  const showChart = () => {
    feel.touch();
    setStop(null);
    setCharted(!isCharted);
    if (!isCharted) list.current?.scrollToOffset({ offset: headingAt - top - OVER_HEAD, animated: true });
  };
  const show = (to: Version) => {
    if (to.toReveal) return router.push({ pathname: "/reveal/[token]", params: { token: to.toReveal, person: Number(to.key.split(" ")[1]) } });
    setAsked(to.key);
  };

  // Behind a group, there are people.
  const source = version?.source;
  const group = source?.from === "group" && !isOfGroup ? { label: t("See the group {name}", { name: version!.name }), code: source.code } : undefined;

  // Of a group, not everyone ranks this music.
  const { data: counted } = useQuery({
    ...groupRankingQuery(source?.from === "group" ? source.code : "", kind, source?.from === "group" ? source.deezerId : 0),
    enabled: source?.from === "group",
    select: ({ nb_people }) => nb_people,
  });
  const members = version?.told;
  const about = counted !== undefined && members && !members.startsWith(`${counted} `) ? t("{n} of {members}", { n: counted, members }) : members;

  const under = chart === "tracks" ? disc[stop ?? -1] : undefined;
  const told = under
    ? `${under.track.title}, ${nth(places.get(under.track.track_id)!)}${under.figure ? `, ${under.figure}` : ""}`
    : isAtMoment
      ? stop === 0 ? t("Before the first duel") : t("After {duels}", { duels: plural(history.duels[stop!]!, "duel") })
      : undefined;
  // Once arrows were asked for or taken away, the line stays a button: it is where they come back from.
  const canCompare = rivals.length > 0 && (rival !== undefined || against !== undefined);
  const b = (words: ReactNode) => <Words kind="small" style={styles.of}>{words}</Words>;
  const compared = rival && !told && (version?.key === "us" || version?.key === "me" ? t("{told}, compared with <b>{name}</b>", { told: version.told, name: rival.of, b }) : t("Compared with <b>{name}</b>", { name: rival.of, b }));

  const buttons: GlassButton[] = [
    listenTo(kind, id),
    ...(kind === "playlist" && search === null ? [{ icon: "search", label: t("Search in this playlist"), onPress: () => { setSearch(""); setCharted(false); } } as const] : []),
    ...(choices.length > 0 ? [{ icon: "more", label: t("More"), choices } as const] : []),
  ];
  const line = (
    <View style={styles.line}>
      <Words kind="small" quiet numberOfLines={1} style={styles.count}>
        {compared || (told ?? about ?? " ")}
      </Words>
      {canCompare && !told && <Icon name="down" size={17} color={colors.quiet} />}
    </View>
  );

  const renderLine = ({ item, index }: { item: Song; index: number }) => {
    const { track_id } = item.track;
    const place = isAtMoment ? (item.matches_played > 0 ? index + 1 : null) : (places.get(track_id) ?? null);
    const theirs = rivalPlaces?.get(track_id);
    // That of the moment touched on the chart.
    const then = isAtMoment ? history.ratings[track_id]?.[stop!] : undefined;
    return (
      <SongRow
        row={item}
        place={isRanked ? place : undefined}
        whyNone={version?.key === "everyone" ? t("Too few people ranked it yet") : undefined}
        isApart={isRanked && !isAtMoment && index > 0 && item === waiting[0]}
        up={!rivalPlaces || !isRanked ? undefined : theirs === undefined || place === null ? null : theirs - place}
        color={colorOf.get(track_id)}
        isMixed={kind === "playlist"}
        isAhead={isInOrder && !isAtMoment && place === 1 && item.isAhead}
        figure={!(hasNumbers || chart === "tracks") || !isRanked || place === null ? undefined : then === undefined ? item.figure : ratingOf(then)}
        isLit={under === item}
        onMore={isTheirs ? undefined : onMore}
      />
    );
  };

  return (
    <WithBubbles>
      <Over title={title} buttons={buttons} scrolled={scrolled} titleLeaves={100}>
        <Animated.FlatList
          ref={list}
          data={lines}
          keyExtractor={({ track }) => String(track.track_id)}
          renderItem={renderLine}
          itemLayoutAnimation={LinearTransition.duration(isAtMoment ? 260 : 620).easing(Easing.bezier(0.22, 1, 0.36, 1))}
          onScroll={onScroll}
          scrollEventThrottle={16}
          initialNumToRender={14}
          windowSize={7}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[inRoom, { paddingBottom: FOOT + bottom }]}
          ListEmptyComponent={
            songs || error ? <Words quiet style={styles.none}>{search ? t("No song by that name here") : ((songs ? none : error?.message) ?? t("No song here"))}</Words> : <ActivityIndicator color={colors.text} style={styles.loading} />
          }
          ListFooterComponent={
            <>
              {isRanked && !search && (
                <Pressable accessibilityRole="button" onPress={() => router.push("/how-it-works")} style={({ pressed }) => [styles.how, pressed && styles.dim]}>
                  <Words kind="small" quiet>
                    {t("How it works")}
                  </Words>
                </Pressable>
              )}
            </>
          }
          ListHeaderComponent={
            <View style={{ paddingTop: top + OVER_HEAD }}>
              <View style={styles.haze} pointerEvents="none">
                <Haze url={picture} />
                <Fade from={1} to={0.45} />
              </View>
              {header}
              <FacesRow versions={versions} shown={next?.key ?? "me"} onShow={show} onInvite={onInvite} />
              <View onLayout={({ nativeEvent }) => setHeadingAt(nativeEvent.layout.y)}>
                {search === null ? (
                  <View style={styles.heading}>
                    <View style={styles.told}>
                      <Words kind="heading" numberOfLines={version?.key === "us" ? 2 : 1}>{version?.title ?? " "}</Words>
                      {nextError && nextError !== error ? (
                        <Words kind="small" quiet>{nextError.message}</Words>
                      ) : canCompare && !told ? (
                        <Menu
                          label={rival ? t("Compared with {name}", { name: rival.of }) : t("Compare")}
                          choices={[
                            ...rivals.map((v) => ({ title: v.key === "me" ? t("Me") : v.key === "us" ? v.title : v.name, isOn: v === rival, onPress: () => setAgainst(v.key) })),
                            { title: t("Nobody"), isOn: !rival, isApart: true, onPress: () => setAgainst(null) },
                          ]}
                        >
                          {line}
                        </Menu>
                      ) : (
                        line
                      )}
                    </View>
                    {group && (
                      <Pressable accessibilityRole="button" accessibilityLabel={group.label} onPress={() => router.push({ pathname: "/group/[code]", params: { code: group.code } })} style={styles.chart}>
                        <Icon name="people" />
                      </Pressable>
                    )}
                    {(hasTime || hasTracks) && (
                      <Pressable accessibilityRole="button" accessibilityLabel={t(isCharted ? "Hide the chart" : "Show the chart")} accessibilityState={{ expanded: isCharted }} onPress={showChart} style={styles.chart}>
                        <Icon name="chart" color={isCharted ? colors.lilac : colors.text} />
                      </Pressable>
                    )}
                  </View>
                ) : (
                  <View style={styles.search}>
                    <Seek value={search} onChange={setSearch} hint={t("Title or artist")} label={t("Search in this playlist")} opensKeyboard style={styles.field} />
                    <Pressable accessibilityRole="button" onPress={() => setSearch(null)} style={styles.cancel}>
                      <Words>{t("Cancel")}</Words>
                    </Pressable>
                  </View>
                )}
              </View>
              {chart && (
                <Animated.View entering={FadeIn.duration(250)}>
                  {hasTime && hasTracks && (
                    <View style={styles.halves}>
                      <Halves among={{ time: t(CHARTS.time), tracks: t(CHARTS.tracks) }} value={chart} onChange={(to) => { setStop(null); setChosen(to); }} />
                    </View>
                  )}
                  {chart === "tracks" ? (
                    <TrackByTrack songs={heights} litId={under?.track.track_id ?? heardId} at={stop} onStop={onSong} />
                  ) : history && history.duels.length > 1 ? (
                    <OverTime tracks={ranked} history={history} heardId={heardId} at={stop} onStop={onStop} onToday={onToday} />
                  ) : (
                    <ActivityIndicator color={colors.text} style={styles.drawing} />
                  )}
                </Animated.View>
              )}
            </View>
          }
        />
        {foot}
        <ListenBubble kind={kind} top={top + OVER_HEAD + 4} right={OVER_SIDE + middleOf(0, buttons.length)} />
      </Over>
    </WithBubbles>
  );
}

const styles = StyleSheet.create({
  haze: { position: "absolute", top: -300, left: -300, right: -300, height: 780 },
  heading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 74, paddingTop: 14, paddingBottom: 8, paddingLeft: SIDE, paddingRight: 8 },
  told: { flex: 1, minWidth: 0, gap: 4 },
  line: { flexDirection: "row", alignItems: "center", gap: 3, alignSelf: "flex-start", maxWidth: "100%" },
  count: { flexShrink: 1, fontVariant: ["tabular-nums"] },
  of: { fontWeight: "600" },
  chart: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  halves: { paddingBottom: 14 },
  drawing: { height: 180 },
  loading: { padding: 40 },
  search: { flexDirection: "row", alignItems: "center", paddingVertical: 14, paddingLeft: SIDE },
  field: { flex: 1 },
  cancel: { height: 46, paddingHorizontal: 16, justifyContent: "center" },
  none: { padding: SIDE },
  how: { alignSelf: "center", minHeight: 44, marginTop: 14, paddingHorizontal: SIDE, justifyContent: "center" },
  dim: { opacity: 0.6 },
});
