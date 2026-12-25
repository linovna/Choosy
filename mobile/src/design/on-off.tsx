import { StyleSheet, Switch, View } from "react-native";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** Something that is on or off, on its own line. */
export function OnOff({ title, value, onChange }: { title: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={styles.line}>
      <Words style={styles.title}>{title}</Words>
      {/* On an iPhone, React Native puts it at the top of its line. */}
      <Switch accessibilityLabel={title} value={value} onValueChange={onChange} trackColor={{ true: colors.purple }} style={styles.switch} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 54, paddingHorizontal: SIDE },
  title: { flex: 1, minWidth: 0 },
  switch: { alignSelf: "center" },
});
