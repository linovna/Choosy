import type { Person } from "@choosy/shared/api";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Face } from "@/design/face";
import { Icon } from "@/design/icon";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import type { Version } from "@/ranking/versions";

/** Who made a ranking: a face, two when it is made together, a globe for everyone. */
export function Whose({ people, size }: { people: Person[]; size: number }) {
  const [first, second] = people;
  if (!first) {
    return (
      <View style={[styles.world, { width: size, height: size, borderRadius: size / 2 }]}>
        <Icon name="world" size={size * 0.54} />
      </View>
    );
  }
  if (!second) return <Face person={first} size={size} />;
  const one = size * 0.67;
  return (
    <View style={{ width: size, height: size }}>
      <Face person={first} size={one} />
      <View style={[styles.second, { borderRadius: size, width: one + 4, height: one + 4 }]}>
        <Face person={second} size={one} />
      </View>
    </View>
  );
}

interface FacesRowProps {
  versions: Version[];
  shown: Version["key"];
  onShow: (version: Version) => void;
  onInvite?: () => void;
}

const FACE = 48;

/** Whose ranking of this music shows: a face each, and a way to add one, always in sight. */
export function FacesRow({ versions, shown, onShow, onInvite }: FacesRowProps) {
  if (versions.length < 2) {
    if (!onInvite) return null;
    return (
      <Pressable accessibilityRole="button" onPress={onInvite} style={({ pressed }) => [styles.alone, pressed && styles.pressed]}>
        <View style={styles.plus}>
          <Icon name="plus" />
        </View>
        <View style={styles.words}>
          <Words kind="strong">Rank it with a friend</Words>
          <Words kind="small" quiet>
            Do you hear the same thing?
          </Words>
        </View>
      </Pressable>
    );
  }
  return (
    <View style={styles.row}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.faces} contentContainerStyle={styles.line}>
        {versions.map((version) => (
          <Pressable
            key={version.key}
            accessibilityRole="button"
            accessibilityLabel={version.toReveal ? `${version.name} answered you` : version.title}
            accessibilityState={{ selected: version.key === shown }}
            onPress={() => {
              feel.touch();
              onShow(version);
            }}
            style={styles.face}
          >
            <View style={[styles.ring, version.key === shown && styles.on, version.toReveal !== undefined && styles.unseen]}>
              <Whose people={version.people} size={FACE} />
            </View>
            <Words maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.name, version.key === shown && styles.nameOn]}>
              {version.name}
            </Words>
          </Pressable>
        ))}
      </ScrollView>
      {onInvite && (
        <Pressable accessibilityRole="button" onPress={onInvite} style={({ pressed }) => [styles.face, styles.invite, pressed && styles.pressed]}>
          <View style={styles.ring}>
            <View style={styles.plus}>
              <Icon name="plus" />
            </View>
          </View>
          <Words maxFontSizeMultiplier={1.2} style={styles.name}>
            Invite
          </Words>
        </Pressable>
      )}
    </View>
  );
}

const RING = 2.5;
const styles = StyleSheet.create({
  world: { alignItems: "center", justifyContent: "center", backgroundColor: colors.raised },
  second: { position: "absolute", right: -2, bottom: -2, borderWidth: 2, borderColor: colors.page, overflow: "hidden" },
  row: { flexDirection: "row" },
  faces: { flex: 1, minWidth: 0 },
  // A face shows by half at the end of the row, on every width of iPhone: one sees that it goes on.
  line: { gap: 3, paddingHorizontal: 14, paddingBottom: 6 },
  face: { width: 68, alignItems: "center", gap: 6 },
  ring: { padding: RING, borderWidth: RING, borderColor: "transparent", borderRadius: FACE },
  on: { borderColor: colors.text },
  unseen: { borderColor: colors.purple },
  name: { fontSize: 13.5, lineHeight: 18, color: colors.quiet },
  nameOn: { color: colors.text, fontWeight: "600" },
  invite: { marginRight: 8 },
  plus: { width: FACE, height: FACE, borderRadius: FACE / 2, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised },
  alone: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 64, paddingHorizontal: SIDE },
  words: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
});
