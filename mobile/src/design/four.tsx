import type { Playlist } from "@choosy/shared/api";
import { StyleSheet, View } from "react-native";
import { Cover } from "@/design/cover";
import { colors } from "@/design/theme";

interface FourProps {
  music: Playlist[];
  size: number;
  corner?: number;
}

/** Four covers in the place of one: a mix. With fewer, some are taller, cut at their sides: twice the same would look like a mistake. */
export function Four({ music, size, corner = 8 }: FourProps) {
  const shown = music.slice(0, 4);
  const half = size / 2;
  // Two share it by the middle; of three, the first one has a whole side.
  const isTall = (i: number) => shown.length === 2 || (shown.length === 3 && i === 0);
  return (
    <View style={[styles.all, { width: size, height: size, borderRadius: corner }]}>
      {shown.map(({ playlist_id, picture_big, picture_med }, i) =>
        isTall(i) ? (
          <View key={playlist_id} style={[styles.tall, { width: half, height: size }]}>
            <Cover url={size > 84 ? (picture_big ?? picture_med) : picture_med} size={size} corner={0} style={{ marginLeft: -half / 2 }} />
          </View>
        ) : (
          <Cover key={playlist_id} url={picture_med} size={shown.length === 1 ? size : half} corner={0} />
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // From top to bottom, then to the right: a tall one leaves a whole column to the others.
  all: { flexDirection: "column", flexWrap: "wrap", overflow: "hidden", backgroundColor: colors.raised },
  tall: { overflow: "hidden" },
});
