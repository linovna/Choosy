import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import type { ReactElement } from "react";
import { memo, useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, ZoomIn, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useInRoom, useRoom } from "@/design/room";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Foot, FOOT } from "@/design/foot";
import { Icon } from "@/design/icon";
import { Late, TURNING } from "@/design/late";
import { OnOff } from "@/design/on-off";
import { TILE_CORNER } from "@/design/part";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { Looking } from "@/mascot/looking";
import { beReady, isEmpty, useStartWith } from "@/music/bring";
import { keyOf, type Pick } from "@/music/coming";
import { OVER_HEAD } from "@/pages/over";
import { usePull } from "@/pages/pull";

export interface Pickable extends Pick {
  author: string | null;
  cover: string | null;
  /** The favourite tracks of a profile: personal, so hidden unless one chooses. */
  isLoved?: boolean;
  /** Already in my music. */
  isMine?: boolean;
}

const COLUMNS = 3;
const GAP = 3;
/** What the choice about the playlists takes, above the button. */
const CHOICE = 88;

interface PickWallProps {
  /** Before them, alone on its line, with what there is to say of it. */
  first?: { item: Pickable; words: string };
  items: Pickable[];
  /** Others under them, with their name above. */
  after?: { title: string; items: Pickable[] };
  /** No more than that at once: each one asks Deezer. */
  most: number;
  /** The names under the covers, when these do not say enough. */
  hasNames?: boolean;
  header: ReactElement;
  /** After the last cover. */
  footer?: ReactElement;
  empty?: ReactElement;
  /** What it shows may change: pulled down, it is asked again. `at`: how far down the wall is. `top`: where it begins, under the buttons. */
  pull?: { at: SharedValue<number>; onRefresh: () => Promise<unknown>; top: number };
}

/** Covers to touch, then one button that adds them all. What is picked stays so while the wall shows something else. */
export function PickWall({ first, items, after, most, hasNames = false, header, footer, empty, pull }: PickWallProps) {
  const own = useSharedValue(0);
  const { taken, moved, letGo, lower, looking } = usePull(pull?.at ?? own, pull?.onRefresh);
  const onScroll = useAnimatedScrollHandler({ onScroll: ({ contentOffset }) => moved(contentOffset.y), onBeginDrag: taken, onEndDrag: letGo });
  const { lowered } = looking;
  const isLower = useAnimatedStyle(() => ({ opacity: lowered.value > 0 ? 1 : 0 }));
  const width = useRoom();
  const inRoom = useInRoom();
  const { bottom } = useSafeAreaInsets();
  const [picks, setPicks] = useState<Pickable[]>([]);
  const start = useStartWith();
  const { reset, isPending, error } = start;
  const picked = useMemo(() => new Set(picks.map(keyOf)), [picks]);
  // Someone new arrives on Home with them. Else the first duel opens.
  const [isNew] = useState(isEmpty);
  // What a playlist says of someone is theirs to show. Not told, only their favourite tracks are kept from the others.
  const playlists = picks.filter((p) => p.kind === "playlist");
  const [chosen, setChosen] = useState<boolean>();
  const isShown = chosen ?? !playlists.some((p) => p.isLoved);
  const add = () => start.mutate(picks.map((pick) => (pick.kind === "playlist" ? { ...pick, isHidden: !isShown } : pick)));
  const isFull = picks.length >= most;
  const size = (width - (COLUMNS - 1) * GAP) / COLUMNS;

  const rows = useMemo(
    () => [...(first ? [{ key: keyOf(first.item), first }] : []), ...inRows(items), ...(after?.items.length ? [{ key: after.title, title: after.title }, ...inRows(after.items)] : [])],
    [first, items, after],
  );

  const toggle = useCallback(
    (item: Pickable) => {
      feel.touch();
      beReady();
      reset();
      // A choice made for other playlists says nothing of the favourite tracks.
      if (item.isLoved) setChosen(undefined);
      setPicks((all) => (all.some((p) => keyOf(p) === keyOf(item)) ? all.filter((p) => keyOf(p) !== keyOf(item)) : [...all, item]));
    },
    [reset],
  );

  return (
    <>
      {pull && <Looking {...looking} top={pull.top} />}
      <Animated.FlatList
        style={lower}
        onScroll={onScroll}
        scrollEventThrottle={16}
        data={rows}
        keyExtractor={({ key }) => key}
        renderItem={({ item: row }) =>
          "first" in row ? (
            <First {...row.first} isPicked={picked.has(row.key)} isOff={isPending || !!row.first.item.isMine || (isFull && !picked.has(row.key))} onToggle={toggle} />
          ) : "title" in row ? (
            <Words kind="heading" style={styles.part}>
              {row.title}
            </Words>
          ) : (
            <View style={styles.line}>
              {row.items.map((item) => {
                const isPicked = picked.has(keyOf(item));
                return <Tile key={keyOf(item)} item={item} size={size} hasName={hasNames} isPicked={isPicked} isOff={isPending || !!item.isMine || (isFull && !isPicked)} isPale={!!item.isMine || (isFull && !isPicked)} onToggle={toggle} />;
              })}
            </View>
          )
        }
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        ListEmptyComponent={empty}
        initialNumToRender={8}
        windowSize={7}
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[inRoom, { paddingBottom: FOOT + bottom + (playlists.length > 0 ? CHOICE : 0) }]}
      />
      {/* Lowered, the edge of the list would show there. */}
      {pull && <Animated.View pointerEvents="none" style={[styles.clock, { height: pull.top - OVER_HEAD }, isLower]} />}
      {pull && !looking.isBusy && <Late top={pull.top - (OVER_HEAD + TURNING) / 2} />}
      {picks.length > 0 && (
        <Foot>
          {error ? (
            <Words style={styles.said}>{error.message}</Words>
          ) : (
            isFull && <Words style={styles.said}>{t("That’s plenty to start with")}</Words>
          )}
          {playlists.length > 0 && (
            <View style={styles.choice}>
              <OnOff
                title={tn(playlists.length, "Show the playlist on my page", "Show the playlists on my page")}
                detail={isShown ? t("Whoever sees your page sees how you rank it.") : t("Only you see it. Its menu changes that at any time.")}
                value={isShown}
                onChange={setChosen}
              />
            </View>
          )}
          <Button title={`${isNew ? t("Add to my music") : t("Start ranking")} (${picks.length})`} isDuel={!isNew} isBusy={isPending} onPress={add} />
        </Foot>
      )}
    </>
  );
}

type Row = { key: string; first: NonNullable<PickWallProps["first"]> } | { key: string; title: string } | { key: string; items: Pickable[] };
const inRows = (items: Pickable[]): Row[] =>
  Array.from({ length: Math.ceil(items.length / COLUMNS) }, (_, i) => {
    const some = items.slice(i * COLUMNS, (i + 1) * COLUMNS);
    return { key: keyOf(some[0]!), items: some };
  });

const Separator = () => <View style={styles.between} />;

function First({ item, words, isPicked, isOff, onToggle }: { item: Pickable; words: string; isPicked: boolean; isOff: boolean; onToggle: (item: Pickable) => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={[item.title, words, item.isMine && t("in my music")].filter(Boolean).join(", ")}
      accessibilityState={{ checked: isPicked, disabled: isOff }}
      disabled={isOff}
      onPress={() => onToggle(item)}
      style={({ pressed }) => [styles.first, isPicked && styles.chosen, pressed && styles.pressed, isOff && !isPicked && styles.pale]}
    >
      <Cover url={item.cover} size={84} corner={6} />
      <View style={styles.told}>
        <Words kind="strong">{item.title}</Words>
        <Words kind="small" quiet>
          {item.isMine ? t("In my music") : words}
        </Words>
      </View>
      {isPicked && (
        <Animated.View entering={ZoomIn.springify().damping(14).stiffness(320)} style={styles.mark}>
          <Icon name="check" size={19} width={3} />
        </Animated.View>
      )}
    </Pressable>
  );
}

interface TileProps {
  item: Pickable;
  size: number;
  hasName: boolean;
  isPicked: boolean;
  isOff: boolean;
  isPale: boolean;
  onToggle: (item: Pickable) => void;
}

/** There can be hundreds: a pick only draws its own again. */
const Tile = memo(function Tile({ item, size, hasName, isPicked, isOff, isPale, onToggle }: TileProps) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={[item.title, item.author, item.isMine && t("in my music")].filter(Boolean).join(", ")}
      accessibilityState={{ checked: isPicked, disabled: isOff }}
      disabled={isOff}
      onPress={() => onToggle(item)}
      style={({ pressed }) => [{ width: size }, pressed && styles.pressed, isPale && styles.pale]}
    >
      <Cover url={item.cover} size={size} corner={0} />
      {isPicked && (
        <View style={[styles.picked, { width: size, height: size }]}>
          <Animated.View entering={ZoomIn.springify().damping(14).stiffness(320)} style={styles.check}>
            <Icon name="check" size={19} width={3} />
          </Animated.View>
        </View>
      )}
      {hasName && (
        <View style={styles.names}>
          <Words kind="small" numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.name}>
            {item.title}
          </Words>
          <Words kind="small" quiet numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.author}>
            {item.isMine ? t("In my music") : item.author}
          </Words>
        </View>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  line: { flexDirection: "row", gap: GAP },
  first: { flexDirection: "row", alignItems: "center", gap: 14, marginHorizontal: SIDE, marginBottom: 14, padding: 12, borderRadius: 20, borderWidth: 2, borderColor: colors.card, backgroundColor: colors.card },
  chosen: { borderColor: colors.purple },
  told: { flex: 1, minWidth: 0, gap: 3 },
  mark: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: colors.purple },
  part: { paddingTop: 30, paddingBottom: 14, paddingHorizontal: SIDE },
  between: { height: GAP },
  pressed: { opacity: 0.7 },
  pale: { opacity: 0.35 },
  picked: { position: "absolute", top: 0, left: 0, borderWidth: 4, borderColor: colors.purple, backgroundColor: "rgba(15, 13, 19, 0.35)" },
  check: { position: "absolute", right: 7, bottom: 7, width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: colors.purple },
  names: { paddingHorizontal: 8, paddingTop: 6, paddingBottom: 12 },
  name: { fontSize: 13.5, fontWeight: "600" },
  author: { fontSize: 13 },
  clock: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: colors.page },
  choice: { marginBottom: 12, borderRadius: TILE_CORNER, backgroundColor: colors.card },
  said: { textAlign: "center", fontWeight: "600", paddingBottom: 12 },
});
