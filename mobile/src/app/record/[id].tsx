import { usePlaylist, useMe } from "@choosy/shared/queries";
import { recordOf } from "@choosy/shared/ranking";
import { skinOf } from "@choosy/shared/trophies/skins";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/design/button";
import { GlassButtons } from "@/design/glass";
import { Haze } from "@/design/haze";
import { metals, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { RecordInHand } from "@/records/record-in-hand";
import { nameOf, stateOf } from "@/records/names";

/** A record in the hand, mine or that of someone else: it leans under the finger, and a touch plays its scene. `from`: the screen under it, when it is its ranking. */
export default function RecordHeld() {
  const { id, from } = useLocalSearchParams<"/record/[id]", { from?: string }>();
  const { data: playlist } = usePlaylist(Number(id));
  const { data: me } = useMe();
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { record } = playlist ? recordOf(playlist) : {};
  if (!playlist || !record) return null;
  const isTheirs = playlist.role === "viewer";
  const worn = isTheirs ? playlist.owner.record_skin : me?.record_skin;
  return (
    <View style={styles.all}>
      <Haze url={playlist.picture_med} />
      <View style={styles.middle}>
        <RecordInHand record={record} skin={skinOf(playlist.record_skin ?? worn)} ranking={playlist.playlist_id} size={Math.min(290, width * 0.72)} />
        <View style={styles.words}>
          <Words kind="title" style={{ color: metals[record] }}>
            {nameOf(record)}
          </Words>
          <Words kind="strong" style={styles.center}>
            {playlist.title}
          </Words>
          <Words quiet>{isTheirs ? `Won by ${playlist.owner.username}` : stateOf(playlist)}</Words>
        </View>
      </View>
      {from !== "ranking" && (
        <View style={[styles.see, { bottom: bottom + 16 }]}>
          <Button title="See the ranking" kind="white" onPress={() => router.replace({ pathname: "/ranking/[id]", params: { id } })} />
        </View>
      )}
      <View style={[styles.close, { top: top + 6 }]}>
        <GlassButtons buttons={[{ icon: "cross", label: "Close", onPress: router.back }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1 },
  middle: { flex: 1, alignItems: "center", justifyContent: "center", gap: 40, paddingHorizontal: SIDE },
  words: { alignItems: "center", gap: 6 },
  center: { textAlign: "center" },
  see: { position: "absolute", left: SIDE, right: SIDE },
  close: { position: "absolute", left: 12 },
});
