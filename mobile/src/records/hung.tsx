import type { ProfilePlaylist } from "@choosy/shared/api";
import { recordOf } from "@choosy/shared/ranking";
import { metalOf, nameOf } from "@choosy/shared/record-names";
import { dressOf } from "@choosy/shared/trophies/skins";
import { memo, type ReactElement } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useInRoom, useRoom } from "@/design/room";
import { Cover } from "@/design/cover";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { Over, OVER_HEAD } from "@/pages/over";
import { Record } from "@/records/record";

const GAP = 10;

export type Ranked = Pick<ProfilePlaylist, "playlist_id" | "title" | "picture_med" | "picture_big" | "record_skin" | "mixed_skin" | "nb_rounds" | "record_progress" | "nb_comparisons">;

const RAREST_FIRST = ["diamond", "platinum", "gold"];
const rankOf = (ranked: Ranked) => RAREST_FIRST.indexOf(recordOf(ranked).record ?? "");
/** The rankings that earned a record: the rarest first, then those that took the most duels. */
export const recordsAmong = <T extends Ranked>(all: T[]): T[] =>
  all.filter((p) => recordOf(p).record).sort((a, b) => rankOf(a) - rankOf(b) || b.nb_comparisons - a.nb_comparisons);

interface WallProps {
  all: Ranked[];
  /** The one their owner wears. */
  skin: string | null | undefined;
  onOpen: (ranked: Ranked) => void;
}

/** Records, each hung on its cover, three in a row: the skin says what was won, the cover on what. */
export function Wall({ all, ...rest }: WallProps) {
  return (
    <View style={styles.wall}>
      {all.map((ranked) => (
        <Hung key={ranked.playlist_id} ranked={ranked} {...rest} />
      ))}
    </View>
  );
}

/** The same over a whole screen, where there may be hundreds: only those on screen are drawn. */
export function Walls({ title, all, skin, onOpen, none }: WallProps & { title: string; /** While they are not known. */ none?: ReactElement }) {
  const { top, bottom } = useSafeAreaInsets();
  const inRoom = useInRoom();
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => scrolled.set(contentOffset.y));
  return (
    <Over title={title} scrolled={scrolled}>
      <Animated.FlatList
        data={all}
        keyExtractor={({ playlist_id }) => String(playlist_id)}
        numColumns={3}
        columnWrapperStyle={styles.line}
        onScroll={onScroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[inRoom, { paddingTop: top + OVER_HEAD, paddingBottom: bottom + 24 }]}
        initialNumToRender={5}
        windowSize={7}
        ListHeaderComponent={
          <Words kind="title" style={styles.top}>
            {title}
          </Words>
        }
        ListEmptyComponent={none}
        renderItem={({ item }) => <Hung ranked={item} skin={skin} onOpen={onOpen} />}
      />
    </Over>
  );
}

const Hung = memo(function Hung({ ranked, skin, onOpen }: Omit<WallProps, "all"> & { ranked: Ranked }) {
  const size = Math.floor((useRoom() - 2 * SIDE - 2 * GAP) / 3);
  const { record } = recordOf(ranked);
  const { playlist_id: id, title, picture_med, picture_big } = ranked;
  if (!record) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${metalOf(record)}`} onPress={() => onOpen(ranked)} style={({ pressed }) => [{ width: size }, pressed && styles.pressed]}>
      <Cover url={picture_big ?? picture_med} size={size} corner={6} />
      <View style={[styles.record, { marginTop: 24 - size * 0.62 }]}>
        <Record record={record} skin={dressOf(ranked, skin)} ranking={id} size={size * 0.62} />
      </View>
      <Words numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.title}>
        {title}
      </Words>
      <Words quiet maxFontSizeMultiplier={1.2} style={styles.metal}>
        {nameOf(record)}
      </Words>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  wall: { flexDirection: "row", flexWrap: "wrap", columnGap: GAP, rowGap: 14, paddingHorizontal: SIDE },
  line: { gap: GAP, paddingHorizontal: SIDE, marginBottom: 14 },
  // As in `Over`.
  top: { paddingHorizontal: SIDE, paddingTop: 8, paddingBottom: 12 },
  pressed: { transform: [{ scale: 0.95 }] },
  record: { alignSelf: "center", filter: "drop-shadow(0 5px 9px rgba(0, 0, 0, 0.6))" },
  title: { paddingTop: 5, fontSize: 13.5, lineHeight: 18, fontWeight: "600", textAlign: "center" },
  metal: { fontSize: 13.5, lineHeight: 17, textAlign: "center" },
});
