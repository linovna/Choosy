import type { Playlist } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { searched, type Match } from "@choosy/shared/music-list";
import { playlistsQuery, songSearchQuery } from "@choosy/shared/queries";
import { useDebounced } from "@choosy/shared/use-debounced";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import kept from "expo-sqlite/kv-store";
import { use, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { useRoom } from "@/design/room";
import { Button } from "@/design/button";
import { GlassButtons } from "@/design/glass";
import { Icon } from "@/design/icon";
import { Menu, type Choice } from "@/design/menu";
import { Missing } from "@/design/missing";
import { Seek } from "@/design/seek";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { CoverEntry, Entry } from "@/music/entry";
import { KINDS, listed, ORDERS, STEPS, type Kind, type Order, type Shown, type Step } from "@/music/filters";
import { Page } from "@/pages/page";
import { OpenPage } from "@/pages/pager";

/** On this phone: whether I look at covers or at lines. */
const VIEW = "music-view";
const GAP = 8;
const COLUMNS = 3;

type Item = Match | Playlist[];

/** All that I rank, and how far each one is. */
export function Music() {
  const asked = useQuery(playlistsQuery);
  const { data: playlists, refetch } = asked;
  const openPage = use(OpenPage);
  const toSearch = () => openPage("Search"); // not shown
  const width = useRoom();
  const [shown, setShown] = useState<Shown>({ order: "last", kind: null, step: null });
  const [inCovers, setInCovers] = useState(() => kept.getItemSync(VIEW) === "covers");
  /** What is typed; null when the search is closed. */
  const [typed, setTyped] = useState<string | null>(null);
  const text = typed?.trim() ?? "";
  const sought = useDebounced(text, 250);
  const { data: songs = [] } = useQuery({ ...songSearchQuery(sought), enabled: sought.length > 0, placeholderData: keepPreviousData });

  const items = useMemo<Item[]>(() => {
    if (!playlists) return [];
    if (text) return searched(playlists, songs, text);
    const list = listed(playlists, shown);
    if (!inCovers) return list.map((playlist) => ({ playlist }));
    return Array.from({ length: Math.ceil(list.length / COLUMNS) }, (_, i) => list.slice(i * COLUMNS, (i + 1) * COLUMNS));
  }, [playlists, shown, inCovers, text, songs]);

  const look = () => {
    kept.setItemSync(VIEW, inCovers ? "lines" : "covers");
    setInCovers(!inCovers);
  };
  const size = (width - 2 * SIDE - (COLUMNS - 1) * GAP) / COLUMNS;
  return (
    <Page
      title={t("Music")}
      buttons={[
        { icon: "search", label: t("Search my music"), onPress: () => setTyped("") },
        { icon: "plus", label: t("Add music"), onPress: toSearch },
      ]}
      head={
        typed === null ? undefined : (
          <View style={styles.search}>
            <Seek value={typed} onChange={setTyped} hint={t("Title, artist or song")} label={t("Search my music")} opensKeyboard style={styles.field} />
            <GlassButtons buttons={[{ icon: "cross", label: t("Close the search"), onPress: () => setTyped(null) }]} />
          </View>
        )
      }
      onRefresh={refetch}
    >
      {(list) => (
        <Animated.FlatList
          {...list}
          data={items}
          keyExtractor={(item) => (Array.isArray(item) ? `covers ${item.map((p) => p.playlist_id).join()}` : String(item.playlist.playlist_id))} // not shown
          renderItem={({ item }) =>
            Array.isArray(item) ? (
              <View style={styles.covers}>
                {item.map((playlist) => (
                  <CoverEntry key={playlist.playlist_id} playlist={playlist} size={size} />
                ))}
              </View>
            ) : (
              <Entry playlist={item.playlist} song={item.song} />
            )
          }
          initialNumToRender={10}
          windowSize={7}
          ListHeaderComponent={typed === null && playlists?.length ? <Choices playlists={playlists} shown={shown} onChange={setShown} inCovers={inCovers} onLook={look} /> : <View style={styles.gap} />}
          ListEmptyComponent={
            text ? (
              <View style={styles.none}>
                <Words kind="heading" style={styles.center}>
                  {t("No “{text}” in your music", { text })}
                </Words>
                <Button title={t("Search everywhere")} kind="calm" onPress={toSearch} />
              </View>
            ) : playlists?.length === 0 ? (
              <View style={styles.none}>
                <Words kind="heading" style={styles.center}>
                  {t("Your music starts with one album")}
                </Words>
                <Words quiet style={styles.center}>
                  {t("The one you know by heart, for instance.")}
                </Words>
                <Button title={t("Find an album")} onPress={toSearch} />
              </View>
            ) : playlists ? undefined : (
              <Missing of={[asked]} />
            )
          }
        />
      )}
    </Page>
  );
}

interface ChoicesProps {
  playlists: Playlist[];
  shown: Shown;
  onChange: (shown: Shown) => void;
  inCovers: boolean;
  onLook: () => void;
}

const checked = (is: boolean) => (is ? { symbol: "checkmark" as const } : {});

/** In what order, and which ones. */
function Choices({ playlists, shown, onChange, inCovers, onLook }: ChoicesProps) {
  const { order, kind, step } = shown;
  const orders = (Object.keys(ORDERS) as Order[]).map((key): Choice => ({ title: t(ORDERS[key].label), ...checked(key === order), onPress: () => onChange({ ...shown, order: key }) }));
  const ofKind = playlists.filter((p) => !kind || p.kind === kind);
  const parts: Choice[] = [
    { title: t("Everything"), ...checked(!kind && !step), onPress: () => onChange({ order, kind: null, step: null }) },
    ...(Object.keys(KINDS) as Kind[]).map((key) => ({ title: t(KINDS[key]), ...checked(key === kind), isOff: !playlists.some((p) => p.kind === key), onPress: () => onChange({ ...shown, kind: key === kind ? null : key }) })),
    ...(Object.keys(STEPS) as Step[]).map((key, i) => ({
      title: t(STEPS[key].label),
      ...checked(key === step),
      isApart: i === 0,
      isOff: !ofKind.some(STEPS[key].has),
      onPress: () => onChange({ ...shown, step: key === step ? null : key }),
    })),
  ];
  const said = [kind && t(KINDS[kind]), step && (kind ? t(STEPS[step].label).toLowerCase() : t(STEPS[step].label))].filter(Boolean).join(", ") || t("Everything");
  const { label, short } = { short: undefined, ...ORDERS[order] };
  return (
    <View style={styles.choices}>
      <Menu label={t("Order: {label}", { label: t(label) })} choices={orders}>
        <View style={styles.choice}>
          <Icon name="order" size={19} color={order === "last" ? colors.quiet : colors.text} />
          <Words maxFontSizeMultiplier={1.2} style={[styles.said, order !== "last" && styles.set]}>
            {t(short ?? label)}
          </Words>
        </View>
      </Menu>
      <Menu label={t("Shown: {said}", { said })} choices={parts}>
        <View style={styles.choice}>
          {step ? <View style={[styles.dot, { backgroundColor: STEPS[step].color }]} /> : <Icon name="sort" size={19} color={kind ? colors.text : colors.quiet} />}
          <Words maxFontSizeMultiplier={1.2} style={[styles.said, (kind || step) && styles.set]}>
            {said}
          </Words>
        </View>
      </Menu>
      <Pressable accessibilityRole="button" accessibilityLabel={inCovers ? t("Show as a list") : t("Show the covers")} onPress={onLook} style={styles.look}>
        <Icon name={inCovers ? "rows" : "covers"} size={22} color={colors.quiet} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  search: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, marginLeft: SIDE - 16 - 4 },
  field: { flex: 1 },
  covers: { flexDirection: "row", gap: GAP, paddingHorizontal: SIDE, paddingBottom: 14 },
  gap: { height: 8 },
  none: { alignItems: "stretch", gap: 20, paddingVertical: 70, paddingHorizontal: 30 },
  center: { textAlign: "center" },
  choices: { flexDirection: "row", alignItems: "center", gap: 22, height: 44, marginBottom: 6, paddingLeft: 18, paddingRight: 6 },
  choice: { flexDirection: "row", alignItems: "center", gap: 7, height: 44 },
  said: { fontSize: 14, lineHeight: 19, fontWeight: "600", color: colors.quiet },
  set: { color: colors.text },
  dot: { width: 11, height: 11, borderRadius: 6 },
  look: { width: 44, height: 44, marginLeft: "auto", alignItems: "center", justifyContent: "center" },
});
