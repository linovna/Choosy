import type { Playlist } from "@choosy/shared/api";
import { useMe } from "@choosy/shared/queries";
import { recordOf } from "@choosy/shared/ranking";
import { dressOf } from "@choosy/shared/trophies/skins";
import { StyleSheet, View } from "react-native";
import { Ring } from "@/design/progress";
import { Record } from "@/records/record";

const THICK = 0.075;

/** How far the next record is, around the one a ranking has. What is next to it says it in words. */
export function RingedRecord({ playlist, size }: { playlist: Playlist; size: number }) {
  const { data: me } = useMe();
  const worn = playlist.role === "viewer" ? playlist.owner.record_skin : me?.record_skin;
  const { record, next, progress } = recordOf(playlist);
  const inside = record && <Record record={record} skin={dressOf(playlist, worn)} ranking={playlist.playlist_id} size={size * 0.795} />;
  if (!next) return inside;
  return (
    <Ring record={record} done={Math.max(0.03, progress)} size={size} thickness={size * THICK}>
      {inside}
    </Ring>
  );
}

/** The same, on the corner of a cover. */
export function Badge({ playlist, size, inset }: { playlist: Playlist; size: number; inset: number }) {
  return (
    <View style={[styles.badge, { width: size + 6, height: size + 6, borderRadius: size, right: inset - 3, bottom: inset - 3 }]}>
      <RingedRecord playlist={playlist} size={size} />
    </View>
  );
}

const styles = StyleSheet.create({ badge: { position: "absolute", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(15, 13, 19, 0.85)" } });
