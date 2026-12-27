import type { Person } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { facesOf, type Version } from "@choosy/shared/versions";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Face } from "@/design/face";
import { Icon } from "@/design/icon";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { useListWhose } from "@/ranking/whose-list";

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

/** In place of a face: someone to invite. */
export function Plus({ size }: { size: number }) {
  return (
    <View style={[styles.world, { width: size, height: size, borderRadius: size / 2 }]}>
      <Icon name="plus" />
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

/** Whose ranking of this music shows: a face each, and the way to add one. When they are too many, the last place opens the list of all. */
export function FacesRow({ versions, shown, onShow, onInvite }: FacesRowProps) {
  const list = useListWhose();
  // One found in the list keeps its place in the row, even once another shows.
  const [beyond, setBeyond] = useState<Version["key"]>();
  const { faces, left } = facesOf(versions, onInvite !== undefined, beyond);
  if (left.some((v) => v.key === shown)) setBeyond(shown);
  if (versions.length < 2) {
    if (!onInvite) return null;
    return (
      <Pressable accessibilityRole="button" onPress={onInvite} style={({ pressed }) => [styles.alone, pressed && styles.pressed]}>
        <Plus size={FACE} />
        <View style={styles.words}>
          <Words kind="strong">{t("Rank it with a friend")}</Words>
          <Words kind="small" quiet>
            {t("Do you hear the same thing?")}
          </Words>
        </View>
      </Pressable>
    );
  }
  return (
    <View style={styles.row}>
      {faces.map((version) => (
        <Place
          key={version.key}
          name={version.name}
          label={version.toReveal ? t("{name} answered you", { name: version.name }) : version.title}
          isOn={version.key === shown}
          isUnseen={version.toReveal !== undefined}
          onPress={() => {
            feel.touch();
            onShow(version);
          }}
        >
          <Whose people={version.people} size={FACE} />
        </Place>
      ))}
      {left.length > 0 ? (
        <Place
          name={left.length > 1 ? t("{n} more", { n: left.length }) : t("More")}
          label={left.length > 1 ? t("{n} more rankings", { n: left.length }) : t("More rankings")}
          isUnseen={left.some((v) => v.toReveal !== undefined)}
          onPress={() => {
            feel.touch();
            list({ versions, shown, onShow, onInvite });
          }}
        >
          <View style={[styles.world, styles.more]}>
            <Icon name="more" />
          </View>
        </Place>
      ) : (
        onInvite && (
          <Place name={t("Invite")} label={t("Invite")} onPress={onInvite}>
            <Plus size={FACE} />
          </Place>
        )
      )}
    </View>
  );
}

interface PlaceProps {
  name: string;
  label: string;
  /** Undefined: not a ranking. */
  isOn?: boolean;
  isUnseen?: boolean;
  onPress: () => void;
  children: ReactNode;
}

/** One of the places of the row. */
function Place({ name, label, isOn, isUnseen = false, onPress, children }: PlaceProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={isOn === undefined ? undefined : { selected: isOn }}
      onPress={onPress}
      style={({ pressed }) => [styles.face, pressed && styles.pressed]}
    >
      <View style={[styles.ring, isOn && styles.on, isUnseen && styles.unseen]}>{children}</View>
      <Words maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.name, isOn && styles.nameOn]}>
        {name}
      </Words>
    </Pressable>
  );
}

const RING = 2.5;
const styles = StyleSheet.create({
  world: { alignItems: "center", justifyContent: "center", backgroundColor: colors.raised },
  second: { position: "absolute", right: -2, bottom: -2, borderWidth: 2, borderColor: colors.page, overflow: "hidden" },
  row: { flexDirection: "row", paddingHorizontal: 10, paddingBottom: 6 },
  // Five fill the width of every iPhone.
  face: { width: "20%", maxWidth: 92, alignItems: "center", gap: 6, paddingHorizontal: 2 },
  ring: { padding: RING, borderWidth: RING, borderColor: "transparent", borderRadius: FACE },
  on: { borderColor: colors.text },
  unseen: { borderColor: colors.purple },
  name: { fontSize: 13.5, lineHeight: 18, color: colors.quiet },
  nameOn: { color: colors.text, fontWeight: "600" },
  more: { width: FACE, height: FACE, borderRadius: FACE / 2 },
  alone: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 64, paddingHorizontal: SIDE },
  words: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
});
