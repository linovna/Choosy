import type { TasteMap, User } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { tasteMapQuery } from "@choosy/shared/queries";
import { rarityVerdict } from "@choosy/shared/rarity";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { useRoom } from "@/design/room";
import { Face } from "@/design/face";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

const HEIGHT = 136;
const MARGIN = 16;
const FACE = 48;
/** Beside me, without hiding the words. */
const AROUND = 3;

const LIGHTS = [
  { colour: "#6b2fd6", x: "30%", y: "95%", r: "52%" },
  { colour: "#d8431d", x: "66%", y: "5%", r: "42%" },
  { colour: "#1d86d8", x: "98%", y: "85%", r: "46%" },
];

/** The way to the map of tastes, and what it says of me. */
export function MapCard({ me }: { me: User }) {
  const router = useRouter();
  const width = useRoom();
  const { data: map } = useQuery(tasteMapQuery);
  if (!map || map.crowd.length === 0) return null;
  const says = map.me ? rarityVerdict(map.me.rarity) : t("Where everyone’s taste is, and soon yours");
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${t("Taste map")}. ${says}`} onPress={() => router.push("/map")} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <Svg style={StyleSheet.absoluteFill}>
        <Defs>
          {LIGHTS.map(({ colour, x, y, r }) => (
            <RadialGradient key={colour} id={colour.slice(1)} cx={x} cy={y} r={r}>
              <Stop offset={0} stopColor={colour} />
              <Stop offset={1} stopColor={colour} stopOpacity={0} />
            </RadialGradient>
          ))}
          <LinearGradient id="shade" x1={0} y1={0} x2={0.78} y2={0}>
            <Stop offset={0} stopColor={colors.page} stopOpacity={0.72} />
            <Stop offset={1} stopColor={colors.page} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="#1a1230" />
        {LIGHTS.map(({ colour }) => (
          <Rect key={colour} width="100%" height="100%" fill={`url(#${colour.slice(1)})`} />
        ))}
        <Rect width="100%" height="100%" fill="url(#shade)" />
      </Svg>
      {beside(map, width - 2 * MARGIN).map(({ friend, left, top, size }) => (
        <View key={friend.user_id} style={[styles.face, { left, top, borderRadius: size }]}>
          <Face person={friend} size={size} />
        </View>
      ))}
      {map.me && (
        <View style={[styles.face, { left: middleOf(width - 2 * MARGIN) - FACE / 2, top: (HEIGHT - FACE) / 2, borderRadius: FACE }]}>
          <Face person={me} size={FACE} />
        </View>
      )}
      <View style={styles.words}>
        <Words kind="heading" style={styles.title}>
          {t("Taste map")}
        </Words>
        <Words kind="small" maxFontSizeMultiplier={1.2}>
          {says}
        </Words>
      </View>
    </Pressable>
  );
}

const middleOf = (width: number) => width * 0.78;

/** The closest friends, in the order they have around me on the map. Not where exactly: the card is small, and none hides another. */
function beside({ me, friends }: TasteMap, width: number) {
  if (!me) return [];
  const far = ({ x, y }: { x: number; y: number }) => Math.hypot(x - me.x, y - me.y);
  const angle = ({ x, y }: { x: number; y: number }) => Math.atan2(me.y - y, x - me.x);
  return [...friends]
    .sort((a, b) => far(a) - far(b))
    .slice(0, AROUND)
    .map((friend, i) => ({ friend, size: 32 - 3 * i }))
    .sort((a, b) => angle(a.friend) - angle(b.friend))
    .map(({ friend, size }, i) => {
      const turn = -2.2 + (i / AROUND) * 2 * Math.PI;
      return { friend, size, left: middleOf(width) + Math.cos(turn) * 56 - size / 2, top: HEIGHT / 2 + Math.sin(turn) * 44 - size / 2 };
    });
}

const styles = StyleSheet.create({
  card: { height: HEIGHT, marginTop: 4, marginHorizontal: MARGIN, borderRadius: 26, overflow: "hidden" },
  pressed: { transform: [{ scale: 0.98 }] },
  face: { position: "absolute", boxShadow: "0 0 0 2.5px white" },
  words: { position: "absolute", left: 18, bottom: 18, width: "56%" },
  title: { fontSize: 24, lineHeight: 28, paddingBottom: 4 },
});
