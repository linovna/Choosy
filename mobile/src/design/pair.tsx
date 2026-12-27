import type { Person } from "@choosy/shared/api";
import { StyleSheet, View } from "react-native";
import { Face } from "@/design/face";

type Someone = Pick<Person, "user_id" | "avatar_url" | "avatar_design">;

/** Two people side by side, one a little over the other. */
export function Pair({ people: [first, second], size, around }: { people: [Someone, Someone]; size: number; around?: string }) {
  return (
    <View style={styles.pair}>
      <Face person={first} size={size} />
      <View style={[{ marginLeft: -size * 0.22, borderRadius: size }, around !== undefined && { borderWidth: 3, borderColor: around }]}>
        <Face person={second} size={size} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ pair: { flexDirection: "row", alignItems: "center" } });
