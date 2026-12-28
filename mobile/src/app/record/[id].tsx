import { api, type Playlist, type RecordName } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { keep, skinsQuery, useMe, usePlaylist, usePlaylistMutation } from "@choosy/shared/queries";
import { recordOf } from "@choosy/shared/ranking";
import { nameOf } from "@choosy/shared/record-names";
import { dressOf, isKnown, skinOf, titleOfNone, titleOfWorn } from "@choosy/shared/trophies/skins";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useInRoom, useRoom } from "@/design/room";
import { Button } from "@/design/button";
import { GlassButtons } from "@/design/glass";
import { Haze } from "@/design/haze";
import { Missing } from "@/design/missing";
import { say } from "@/design/message";
import { colors, metals, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { goBack } from "@/pages/go-home";
import { stateOf } from "@/records/names";
import { Record } from "@/records/record";
import { RecordInHand } from "@/records/record-in-hand";
import { useRankingStories } from "@/story/ranking";

/** A record in the hand, mine or that of someone else: it leans under the finger, a touch plays its scene, and one beside it closes. `from`: the screen under it, when it is its ranking. */
export default function RecordHeld() {
  const { id, from } = useLocalSearchParams<"/record/[id]", { from?: string }>();
  const asked = usePlaylist(Number(id));
  const playlist = asked.data;
  const { data: me } = useMe();
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const width = useRoom();
  const inRoom = useInRoom();
  const [isDressing, setDressing] = useState(false);
  const show = useRankingStories(playlist);
  const { record } = playlist ? recordOf(playlist) : {};
  const close = (
    <View pointerEvents="box-none" style={[styles.close, inRoom, { top: top + 6 }]}>
      <GlassButtons buttons={[{ icon: "cross", label: t("Close"), onPress: isDressing ? () => setDressing(false) : () => goBack(router) }]} />
    </View>
  );
  if (!playlist || !record) {
    return (
      <View style={[styles.all, styles.middle]}>
        {playlist ? <Words quiet>{t("No record on it yet")}</Words> : <Missing of={[asked]} />}
        {close}
      </View>
    );
  }
  const isTheirs = playlist.role === "viewer";
  const worn = isTheirs ? playlist.owner.record_skin : me?.record_skin;
  return (
    <View style={styles.all}>
      <Haze url={playlist.picture_med} />
      <Pressable accessible={false} onPress={() => goBack(router)} style={StyleSheet.absoluteFill} />
      <View style={[styles.middle, inRoom]} pointerEvents="box-none">
        <RecordInHand record={record} skin={dressOf(playlist, worn)} ranking={playlist.playlist_id} size={Math.min(290, width * 0.72)} />
        <View style={styles.words} pointerEvents="none">
          <Words kind="title" style={{ color: metals[record] }}>
            {nameOf(record)}
          </Words>
          <Words kind="strong" style={styles.center}>
            {playlist.title}
          </Words>
          <Words quiet>{isDressing ? (playlist.record_skin ? titleOfWorn(skinOf(playlist.record_skin)) : titleOfNone(worn)) : isTheirs ? t("Won by {name}", { name: playlist.owner.username }) : record === "diamond" ? t("In {duels}", { duels: plural(playlist.nb_comparisons, "duel") }) : stateOf(playlist)}</Words>
        </View>
      </View>
      <View style={[styles.low, inRoom, { paddingBottom: bottom + 16 }]}>
        {isDressing ? (
          <>
            <Dress playlist={playlist} record={record} worn={worn} />
            <Button title={t("Done")} kind="white" onPress={() => setDressing(false)} />
          </>
        ) : (
          <>
            {from !== "ranking" && <Button title={t("See the ranking")} kind="white" onPress={() => router.replace({ pathname: "/ranking/[id]", params: { id } })} />}
            {playlist.role === "owner" && <Button title={t("Change its skin")} kind="calm" onPress={() => setDressing(true)} />}
          </>
        )}
      </View>
      {close}
      {show && !isDressing && (
        <View pointerEvents="box-none" style={[styles.share, inRoom, { top: top + 6 }]}>
          <GlassButtons buttons={[{ icon: "send", label: t("Make a story"), onPress: show }]} />
        </View>
      )}
    </View>
  );
}

const TRY = 74;

/** The skins I found, to try on this record alone, for everyone who sees it. The first follows the others again. */
function Dress({ playlist, record, worn }: { playlist: Playlist; record: RecordName; worn: string | null | undefined }) {
  const { data: skins } = useQuery(skinsQuery);
  const dress = usePlaylistMutation((record_skin: string | null) => api.updatePlaylist(playlist.playlist_id, { record_skin }), keep.playlist);
  const chosen = dress.isPending ? dress.variables : playlist.record_skin;
  const found = [...new Set(["classic", ...(skins ?? []).filter((skin) => skin.is_earned).map((skin) => skin.name)])].filter(isKnown);
  const choose = (name: string | null) => {
    if (name === chosen) return;
    feel.choice();
    dress.mutate(name, { onError: ({ message }) => say(message) });
  };
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel={t("Skin of this record")} style={styles.wall} contentContainerStyle={styles.skins}>
      {[null, ...found].map((name) => (
        <Pressable
          key={name ?? "worn"}
          accessibilityRole="radio"
          accessibilityLabel={name ? titleOfWorn(name) : titleOfNone(worn)}
          accessibilityState={{ checked: name === chosen }}
          onPress={() => choose(name)}
          style={[styles.one, name === chosen && styles.on]}
        >
          {name ? (
            <Record record={record} skin={name} ranking={playlist.playlist_id} size={54} />
          ) : (
            <>
              <View style={styles.faint}>
                <Record record={record} skin={dressOf({ mixed_skin: playlist.mixed_skin }, worn)} ranking={playlist.playlist_id} size={54} />
              </View>
              <Words maxFontSizeMultiplier={1.1} style={styles.like}>
                {titleOfNone(worn)}
              </Words>
            </>
          )}
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1 },
  middle: { flex: 1, alignItems: "center", justifyContent: "center", gap: 40, paddingHorizontal: SIDE },
  words: { alignItems: "center", gap: 6 },
  center: { textAlign: "center" },
  low: { gap: 10, paddingHorizontal: SIDE },
  wall: { flexGrow: 0, marginHorizontal: -SIDE },
  skins: { gap: 10, paddingVertical: 6, paddingHorizontal: SIDE },
  one: { width: TRY, height: TRY, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: colors.line },
  on: { boxShadow: `0 0 0 3px ${colors.purple}` },
  faint: { position: "absolute", opacity: 0.25 },
  like: { fontSize: 13, lineHeight: 16, fontWeight: "600", textAlign: "center" },
  close: { position: "absolute", alignItems: "flex-start", paddingLeft: 12 },
  share: { position: "absolute", alignItems: "flex-end", paddingRight: 12 },
});
