import type { RankedTrack } from "@choosy/shared/api";
import { normalize, nth, plural } from "@choosy/shared/format";
import { historyQuery, tracksQuery, usePlaylist } from "@choosy/shared/queries";
import { orderAt } from "@choosy/shared/rating-history";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, LinearTransition, useAnimatedRef, useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/design/button";
import { Fade } from "@/design/fade";
import { Foot, FOOT } from "@/design/foot";
import type { GlassButton } from "@/design/glass";
import { Halves } from "@/design/halves";
import { Haze } from "@/design/haze";
import { Icon } from "@/design/icon";
import { Seek } from "@/design/seek";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { releaseSound, usePlayingTrackId } from "@/device/player";
import { Over, OVER_HEAD } from "@/pages/over";
import { useRankingChoices } from "@/ranking/choices";
import { RankingHeader } from "@/ranking/header";
import { FIVE, OverTime } from "@/ranking/over-time";
import { SongRow } from "@/ranking/song-row";
import { TrackByTrack } from "@/ranking/track-by-track";

const CHARTS = { time: "Over time", tracks: "Track by track" };
type Chart = keyof typeof CHARTS;

/** The songs without a duel, after the others: a line says so between them. */
const APART = "apart";
type Line = RankedTrack | typeof APART;

/** The songs of an album or of a playlist, as I rank them. */
export default function Ranking() {
  const id = Number(useLocalSearchParams<"/ranking/[id]">().id);
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const { data: playlist, error } = usePlaylist(id);
  const { data: tracks, error: tracksError } = useQuery(tracksQuery(id));
  const [isCharted, setCharted] = useState(false);
  const [chosen, setChosen] = useState<Chart>("time");
  /** Under the finger, on the chart: a moment, or the place of a song on the album. */
  const [stop, setStop] = useState<number | null>(null);
  const [search, setSearch] = useState<string | null>(null);
  const [headingAt, setHeadingAt] = useState(0);
  const heardId = usePlayingTrackId();
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => scrolled.set(contentOffset.y));
  const list = useAnimatedRef<Animated.FlatList<Line>>();
  const choices = useRankingChoices(playlist, router.back);
  useEffect(() => releaseSound, []);

  const isStarted = (playlist?.nb_comparisons ?? 0) > 0;
  const isMine = playlist !== undefined && playlist.role !== "viewer";
  const isMixed = playlist?.kind === "playlist";
  const { data: history } = useQuery({ ...historyQuery(id), enabled: isStarted && isMine && isCharted });

  const { ranked, waiting, places, disc } = useMemo(() => {
    const ranked = (tracks ?? []).filter((t) => t.matches_played > 0);
    return {
      ranked,
      waiting: (tracks ?? []).filter((t) => t.matches_played === 0),
      places: new Map(ranked.map((t, i) => [t.track.track_id, i + 1])),
      disc: [...(tracks ?? [])].sort((a, b) => a.position - b.position),
    };
  }, [tracks]);

  // Over time, only for those who play it: nobody sees the duels of someone else. Track by track, an album whose songs all have a place.
  const hasTime = isStarted && isMine;
  const hasTracks = playlist?.kind === "album" && waiting.length === 0 && ranked.length > 1;
  const chart = !isCharted ? null : chosen === "tracks" && hasTracks ? "tracks" : hasTime ? "time" : null;

  const lines = useMemo<Line[]>(() => {
    if (search?.trim()) {
      const needle = normalize(search);
      return [...ranked, ...waiting].filter(({ track }) => normalize(`${track.title} ${track.artist}`).includes(needle));
    }
    if (chart === "tracks") return disc;
    if (chart === "time" && stop !== null && history && stop < history.duels.length - 1) return orderAt([...ranked, ...waiting], history.ratings, stop);
    return ranked.length > 0 && waiting.length > 0 ? [...ranked, APART, ...waiting] : [...ranked, ...waiting];
  }, [search, chart, disc, ranked, waiting, stop, history]);
  const isInOrder = !search?.trim() && chart !== "tracks";
  const isAtMoment = chart === "time" && stop !== null;

  // One vibration when the first songs change, not at each duel: there may be hundreds.
  const leaders = isAtMoment ? lines.slice(0, 5).map((l) => (l === APART ? "" : l.track.track_id)).join() : null;
  useEffect(() => {
    if (leaders !== null) feel.touch();
  }, [leaders]);
  const onStop = useCallback((at: number | null) => setStop(at), []);
  const onSong = useCallback((at: number | null) => {
    if (at !== null) feel.touch();
    setStop(at);
  }, []);
  const colorOf = useMemo(() => new Map(chart === "time" ? ranked.slice(0, FIVE.length).map((t, i) => [t.track.track_id, FIVE[i]!]) : []), [chart, ranked]);
  const heights = useMemo(() => disc.map((t) => ({ id: t.track.track_id, rating: t.elo_rating })), [disc]);
  const onMore = useCallback(({ track }: Pick<RankedTrack, "track">) => router.push({ pathname: "/ranking/[id]/song", params: { id, track: track.track_id } }), [router, id]);

  const showChart = () => {
    feel.touch();
    setStop(null);
    setCharted(!isCharted);
    if (!isCharted) list.current?.scrollToOffset({ offset: headingAt - top - OVER_HEAD, animated: true });
  };

  if (!playlist || !tracks) {
    return (
      <Over title={playlist?.title}>
        {error || tracksError ? <Words style={styles.message}>{(error ?? tracksError)?.message}</Words> : <ActivityIndicator color={colors.text} style={styles.message} />}
      </Over>
    );
  }

  const under = chart === "tracks" ? disc[stop ?? -1] : undefined;
  const told = under
    ? `${under.track.title}, ${nth(places.get(under.track.track_id)!)}`
    : isAtMoment && history && stop < history.duels.length - 1
      ? stop === 0 ? "Before the first duel" : `After ${plural(history.duels[stop]!, "duel")}`
      : isStarted ? plural(playlist.nb_comparisons, "duel") : `The songs are in the order of the ${playlist.kind}`;

  const buttons: GlassButton[] = [
    ...(isMixed && search === null ? [{ icon: "search", label: "Search in this playlist", onPress: () => { setSearch(""); setCharted(false); } } as const] : []),
    ...(choices.length > 0 ? [{ icon: "more", label: "More", choices } as const] : []),
  ];

  const renderLine = ({ item, index }: { item: Line; index: number }) => {
    if (item === APART) return <Words style={styles.apart}>Not in a duel yet</Words>;
    const { track_id } = item.track;
    const place = isAtMoment ? (item.matches_played > 0 ? index + 1 : null) : (places.get(track_id) ?? null);
    return (
      <SongRow
        row={item}
        place={isStarted ? place : undefined}
        color={colorOf.get(track_id)}
        isMixed={isMixed}
        isAhead={isInOrder && !isAtMoment && place === 1 && item.one_in !== null}
        isLit={under === item}
        onMore={isMine ? onMore : undefined}
      />
    );
  };

  return (
    <Over title={playlist.title} buttons={buttons} scrolled={scrolled} titleLeaves={100}>
      <Animated.FlatList
        ref={list}
        data={lines}
        keyExtractor={(line) => (line === APART ? APART : String(line.track.track_id))}
        renderItem={renderLine}
        itemLayoutAnimation={LinearTransition.duration(isAtMoment ? 260 : 420).easing(Easing.bezier(0.22, 1, 0.36, 1))}
        onScroll={onScroll}
        scrollEventThrottle={16}
        initialNumToRender={14}
        windowSize={7}
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: FOOT + bottom }}
        ListEmptyComponent={<Words quiet style={styles.none}>{search ? "No song by that name here" : "No song here"}</Words>}
        ListHeaderComponent={
          <View style={{ paddingTop: top + OVER_HEAD }}>
            <View style={styles.haze} pointerEvents="none">
              <Haze url={playlist.picture_med} />
              <Fade from={1} to={0.45} />
            </View>
            <RankingHeader playlist={playlist} isMine={isMine} />
            <View onLayout={({ nativeEvent }) => setHeadingAt(nativeEvent.layout.y)}>
              {search === null ? (
                <View style={styles.heading}>
                  <View style={styles.told}>
                    <Words kind="heading">{isStarted ? "My ranking" : "Not ranked yet"}</Words>
                    <Words kind="small" quiet numberOfLines={1} style={styles.count}>
                      {told}
                    </Words>
                  </View>
                  {(hasTime || hasTracks) && (
                    <Pressable accessibilityRole="button" accessibilityLabel={isCharted ? "Hide the chart" : "Show the chart"} accessibilityState={{ expanded: isCharted }} onPress={showChart} style={styles.chart}>
                      <Icon name="chart" color={isCharted ? colors.lilac : colors.text} />
                    </Pressable>
                  )}
                </View>
              ) : (
                <View style={styles.search}>
                  <Seek value={search} onChange={setSearch} hint="Title or artist" label="Search in this playlist" opensKeyboard style={styles.field} />
                  <Pressable accessibilityRole="button" onPress={() => setSearch(null)} style={styles.cancel}>
                    <Words>Cancel</Words>
                  </Pressable>
                </View>
              )}
            </View>
            {chart && (
              <Animated.View entering={FadeIn.duration(250)}>
                {hasTime && hasTracks && (
                  <View style={styles.halves}>
                    <Halves among={CHARTS} value={chart} onChange={(next) => { setStop(null); setChosen(next); }} />
                  </View>
                )}
                {chart === "tracks" ? (
                  <TrackByTrack songs={heights} litId={under?.track.track_id ?? heardId} onStop={onSong} />
                ) : history && history.duels.length > 1 ? (
                  <OverTime tracks={ranked} history={history} heardId={heardId} onStop={onStop} />
                ) : (
                  <ActivityIndicator color={colors.text} style={styles.drawing} />
                )}
              </Animated.View>
            )}
          </View>
        }
      />
      {isMine && tracks.length > 1 && (
        <Foot>
          <Button title={isStarted ? "Keep ranking" : "Rank it"} onPress={() => router.push({ pathname: "/duel/[id]", params: { id } })} />
        </Foot>
      )}
    </Over>
  );
}

const styles = StyleSheet.create({
  message: { padding: SIDE, textAlign: "center" },
  haze: { position: "absolute", top: -300, left: 0, right: 0, height: 780 },
  heading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 74, paddingTop: 14, paddingBottom: 8, paddingLeft: SIDE, paddingRight: 8 },
  told: { flex: 1, minWidth: 0, gap: 4 },
  count: { fontVariant: ["tabular-nums"] },
  chart: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  halves: { paddingBottom: 14 },
  drawing: { height: 180 },
  search: { flexDirection: "row", alignItems: "center", paddingVertical: 14, paddingLeft: SIDE },
  field: { flex: 1 },
  cancel: { height: 46, paddingHorizontal: 16, justifyContent: "center" },
  apart: { paddingTop: 22, paddingBottom: 6, paddingHorizontal: SIDE, fontSize: 15, fontWeight: "600", color: colors.quiet },
  none: { padding: SIDE },
});
