import type { Person } from "@choosy/shared/api";
import { Pressable, StyleSheet, View } from "react-native";
import { Face } from "@/design/face";

type Someone = Pick<Person, "user_id" | "avatar_design">;

/** Two people side by side, one a little over the other. `opens`: what a touch on the first one leads to. */
export function Pair({ people: [first, second], size, around, opens }: { people: [Someone, Someone]; size: number; around?: string; opens?: { label: string; onPress: () => void } }) {
  return (
    <View style={styles.pair}>
      {opens ? (
        <Pressable accessibilityRole="button" accessibilityLabel={opens.label} onPress={opens.onPress} style={({ pressed }) => pressed && { opacity: 0.6 }}>
          <Face person={first} size={size} />
        </Pressable>
      ) : (
        <Face person={first} size={size} />
      )}
      <View style={[{ marginLeft: -size * 0.22, borderRadius: size }, around !== undefined && { borderWidth: 3, borderColor: around }]}>
        <Face person={second} size={size} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ pair: { flexDirection: "row", alignItems: "center" } });
