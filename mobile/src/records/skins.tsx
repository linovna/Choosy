import { areEyes, titleOfEyes } from "@choosy/shared/eyes/names";
import { skinsQuery } from "@choosy/shared/queries";
import { isKnown, ONE_OF_EACH, titleOfWorn } from "@choosy/shared/trophies/skins";
import { useQuery } from "@tanstack/react-query";
import { Pressable, StyleSheet, View } from "react-native";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { Eyes } from "@/mascot/eyes";
import { Record } from "@/records/record";

/** Of what one can wear, for the records or for the eyes. Undefined: one that this version of the app does not know yet. */
export const titleOf = (name: string): string | undefined => (isKnown(name) || name === ONE_OF_EACH ? titleOfWorn(name) : areEyes(name) ? titleOfEyes(name) : undefined);

/** One skin, in gold, or a pair of eyes at rest. */
export function SkinPicture({ name, size }: { name: string; size: number }) {
  if (isKnown(name)) return <Record record="gold" skin={name} size={size} />;
  return (
    <View style={[styles.eyes, { width: size, height: size }]} pointerEvents="none">
      <Eyes height={size * 0.52} skin={name} life="still" isOnlySeen />
    </View>
  );
}

/** Among those that someone found: what I do not have yet, and what we both have. With the feat that earns each. */
export function useTheirSkins(skins: string[]) {
  const { data: all } = useQuery(skinsQuery);
  if (!all) return undefined;
  const mine = new Map(all.map((skin) => [skin.name, skin]));
  const known = skins.filter((name) => titleOf(name)).map((name) => ({ name, title: titleOf(name)!, how: mine.get(name)?.how ?? null, isMine: mine.get(name)?.is_earned ?? false }));
  return { missing: known.filter(({ isMine }) => !isMine), both: known.filter(({ isMine }) => isMine) };
}

/** The way to some skins, and what they are to me: the whole card opens them. */
export function SkinsCard({ names, title, detail, onPress }: { names: string[]; title: string; detail: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${detail}`} onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.words}>
        <Words kind="heading" style={styles.title}>
          {title}
        </Words>
        <Words kind="small" quiet>
          {detail}
        </Words>
      </View>
      <Fan names={names} />
    </Pressable>
  );
}

/** Three of them at most, as a hand of cards. */
function Fan({ names }: { names: string[] }) {
  const shown = names.slice(0, 3);
  return (
    <View style={styles.fan}>
      {shown.map((name, i) => (
        <View key={name} style={[styles.one, PLACES[shown.length - 1]![i]]}>
          <SkinPicture name={name} size={62} />
        </View>
      ))}
    </View>
  );
}

/** For one of them, for two, for three. */
const PLACES = [
  [{ top: 20, left: 28 }],
  [{ top: 20, left: 0 }, { top: 20, left: 56 }],
  [{ top: 4, left: 0 }, { top: 0, left: 56 }, { top: 40, left: 28 }],
];

/** A skin and the feat that earns it. */
export function SkinRow({ name, title, how }: { name: string; title: string; how: string | null }) {
  return (
    <View accessible style={styles.row}>
      <SkinPicture name={name} size={62} />
      <View style={styles.words}>
        <Words kind="strong">{title}</Words>
        {how && (
          <Words kind="small" quiet>
            {how}
          </Words>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 16, marginTop: 34, marginHorizontal: 16, paddingVertical: 18, paddingLeft: 20, paddingRight: 22, borderRadius: 26, backgroundColor: colors.card },
  pressed: { transform: [{ scale: 0.98 }] },
  title: { fontSize: 24, lineHeight: 28, paddingBottom: 2 },
  eyes: { alignItems: "center", justifyContent: "center" },
  fan: { width: 118, height: 102 },
  one: { position: "absolute" },
  row: { flexDirection: "row", alignItems: "center", gap: 16, minHeight: 82, paddingVertical: 8, paddingHorizontal: 20 },
  words: { flex: 1, minWidth: 0, gap: 2 },
});
