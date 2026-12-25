import type { Playlist } from "@choosy/shared/api";
import { useMe } from "@choosy/shared/queries";
import { recordOf } from "@choosy/shared/ranking";
import { dressOf } from "@choosy/shared/trophies/skins";
import { StyleSheet, View } from "react-native";
import { Ring } from "@/design/progress";
import { Record } from "@/records/record";

const THICK = 0.075;

/** On the corner of a cover: how far the next record is, around the one it has. What is next to it says it in words. */
export function Badge({ playlist, size, inset }: { playlist: Playlist; size: number; inset: number }) {
  const { data: me } = useMe();
  const worn = playlist.role === "viewer" ? playlist.owner.record_skin : me?.record_skin;
  const { record, next, progress } = recordOf(playlist);
  const inside = record && <Record record={record} skin={dressOf(playlist, worn)} ranking={playlist.playlist_id} size={size * 0.795} />;
  return (
    <View style={[styles.badge, { width: size + 6, height: size + 6, borderRadius: size, right: inset - 3, bottom: inset - 3 }]}>
      {next ? (
        <Ring record={record} done={Math.max(0.03, progress)} size={size} thickness={size * THICK}>
          {inside}
        </Ring>
      ) : (
        inside
      )}
    </View>
  );
}

const styles = StyleSheet.create({ badge: { position: "absolute", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(15, 13, 19, 0.85)" } });
