import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { LittleButton } from "@/design/button";
import { Tile } from "@/design/part";
import { Cross } from "@/design/round";
import { Words } from "@/design/words";

/** The size of its picture. */
export const OFFERED = 88;

interface OfferProps {
  /** Its colours are behind it all. */
  url?: string | null;
  /** What is offered, large: a cover, the faces of a group. */
  picture: ReactNode;
  title: string;
  /** Who offers it. */
  detail: string;
  yes: { title: string; label?: string; isBusy?: boolean; onPress: () => void };
  no: { label: string; onPress: () => void };
  onPress: () => void;
}

/** Something that a friend offers me: it is looked at first, then answered with one button. A cross puts it away. */
export function Offer({ url, picture, title, detail, yes, no, onPress }: OfferProps) {
  return (
    <Tile url={url} style={styles.offer}>
      <Pressable accessible={false} onPress={onPress} style={({ pressed }) => pressed && styles.pressed}>
        {picture}
      </Pressable>
      <View style={styles.words}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${detail}`} onPress={onPress} style={({ pressed }) => [styles.name, pressed && styles.pressed]}>
          <Words kind="strong" numberOfLines={1}>
            {title}
          </Words>
          <Words kind="small" numberOfLines={1} style={styles.detail}>
            {detail}
          </Words>
        </Pressable>
        <LittleButton {...yes} style={styles.yes} />
      </View>
      <View style={styles.no}>
        <Cross {...no} />
      </View>
    </Tile>
  );
}

const styles = StyleSheet.create({
  offer: { flexDirection: "row", alignItems: "center", gap: 16, marginTop: 4, marginBottom: 12, padding: 16 },
  words: { flex: 1, minWidth: 0 },
  // The cross is beside it.
  name: { paddingRight: 26 },
  detail: { opacity: 0.75 },
  yes: { alignSelf: "flex-start", minHeight: 36, marginTop: 8 },
  no: { position: "absolute", top: 12, right: 12 },
  pressed: { opacity: 0.6 },
});
