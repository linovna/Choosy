import type { ClearestFavourite } from "@choosy/shared/api";
import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Cover } from "@/design/cover";
import { Part, Tile } from "@/design/part";
import { ahead } from "@/device/ahead";
import { Words } from "@/design/words";

const COVER = 68;
const POINT = 12;

/** One song far above the others of its album: each of them is a point on a line, and the favourite is alone at its end. */
export function Clearest({ track, playlist_id, playlist_title, ratings }: ClearestFavourite) {
  const router = useRouter();
  const [first = 0, ...others] = ratings;
  const last = Math.min(...others);
  return (
    <Part title={t("Your clearest favourite")}>
      <Tile url={track.cover_url} onPressIn={() => ahead.ranking(playlist_id)} onPress={() => router.push({ pathname: "/ranking/[id]", params: { id: playlist_id } })} style={styles.tile}>
        <Words kind="heading" style={styles.title}>
          {track.title}
        </Words>
        <Words style={styles.how}>
          {tn(others.length, "Far ahead of the other song of {title}", "Far ahead of the {n} other songs of {title}", { title: playlist_title })}
        </Words>
        <View style={styles.line} accessible={false} importantForAccessibility="no-hide-descendants">
          <View style={styles.track}>
            <Svg width="100%" height={2} style={styles.wire} preserveAspectRatio="none">
              <Defs>
                <LinearGradient id="wire" x1={0} y1={0} x2={1} y2={0}>
                  <Stop offset={0.4} stopColor="white" stopOpacity={0.25} />
                  <Stop offset={1} stopColor="white" stopOpacity={0.9} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height={2} fill="url(#wire)" />
            </Svg>
            {others.map((rating, i) => (
              <View key={i} style={[styles.point, { left: `${((rating - last) / (first - last)) * 100}%` }]} />
            ))}
          </View>
          <View style={styles.cover}>
            <Cover url={track.cover_url} size={COVER} corner={6} />
          </View>
        </View>
      </Tile>
    </Part>
  );
}

const styles = StyleSheet.create({
  tile: { padding: 20 },
  title: { fontSize: 34, lineHeight: 36, letterSpacing: -0.85 },
  how: { paddingTop: 6 },
  line: { height: COVER, marginTop: 20, flexDirection: "row", alignItems: "center" },
  // Up to the middle of the cover, where its own point would be.
  track: { flex: 1, height: POINT, marginRight: -COVER / 2 },
  wire: { position: "absolute", top: POINT / 2 - 1 },
  point: { position: "absolute", width: POINT, height: POINT, borderRadius: POINT / 2, backgroundColor: "#c9c5d1", boxShadow: "0 0 0 2px rgba(15, 13, 19, 0.55)" },
  cover: { borderRadius: 8, boxShadow: "0 0 0 2.5px white, 0 8px 24px rgba(0, 0, 0, 0.5)" },
});
