import type { Playlist } from "@choosy/shared/api";
import { StyleSheet, View } from "react-native";
import { Cover } from "@/design/cover";
import { colors } from "@/design/theme";

interface FourProps {
  music: Playlist[];
  size: number;
  corner?: number;
}

/** Four covers in the place of one: a mix. With fewer, they come back. */
export function Four({ music, size, corner = 8 }: FourProps) {
  // Two face each other from corner to corner, rather than one above itself.
  const order = music.length === 2 ? [0, 1, 1, 0] : [0, 1, 2, 3];
  return (
    <View style={[styles.all, { width: size, height: size, borderRadius: corner }]}>
      {order.map((n, i) => (
        <Cover key={i} url={music[n % music.length]?.picture_med ?? null} size={size / 2} corner={0} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ all: { flexDirection: "row", flexWrap: "wrap", overflow: "hidden", backgroundColor: colors.raised } });
