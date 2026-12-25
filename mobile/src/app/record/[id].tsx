import { usePlaylist, useMe } from "@choosy/shared/queries";
import { recordOf } from "@choosy/shared/ranking";
import { skinOf } from "@choosy/shared/trophies/skins";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GlassButtons } from "@/design/glass";
import { Haze } from "@/design/haze";
import { metals, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { RecordInHand } from "@/records/record-in-hand";
import { nameOf, stateOf } from "@/records/names";

/** One of my records, in the hand: it leans under the finger, and a touch plays its scene. */
export default function RecordHeld() {
  const { data: playlist } = usePlaylist(Number(useLocalSearchParams<"/record/[id]">().id));
  const { data: me } = useMe();
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { record } = playlist ? recordOf(playlist) : {};
  if (!playlist || !record) return null;
  return (
    <View style={styles.all}>
      <Haze url={playlist.picture_med} />
      <View style={styles.middle}>
        <RecordInHand record={record} skin={skinOf(playlist.record_skin ?? me?.record_skin)} ranking={playlist.playlist_id} size={Math.min(290, width * 0.72)} />
        <View style={styles.words}>
          <Words kind="title" style={{ color: metals[record] }}>
            {nameOf(record)}
          </Words>
          <Words kind="strong" style={styles.center}>
            {playlist.title}
          </Words>
          <Words quiet>{stateOf(playlist)}</Words>
        </View>
      </View>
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
  close: { position: "absolute", left: 12 },
});
