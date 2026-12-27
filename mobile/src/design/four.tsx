import type { Playlist } from "@choosy/shared/api";
import { StyleSheet, View } from "react-native";
import { Cover } from "@/design/cover";
import { colors } from "@/design/theme";

interface FourProps {
  music: Playlist[];
  size: number;
  corner?: number;
  /** Taken from the whole list, not only from its beginning. */
  isSpread?: boolean;
}

/** Four covers in the place of one: a mix. With fewer, they come back. */
export function Four({ music, size, corner = 8, isSpread = false }: FourProps) {
  const step = isSpread ? Math.max(1, Math.floor(music.length / 4)) : 1;
  return (
    <View style={[styles.all, { width: size, height: size, borderRadius: corner }]}>
      {[0, 1, 2, 3].map((n) => (
        <Cover key={n} url={music[(n * step) % music.length]?.picture_med ?? null} size={size / 2} corner={0} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ all: { flexDirection: "row", flexWrap: "wrap", overflow: "hidden", backgroundColor: colors.raised } });
