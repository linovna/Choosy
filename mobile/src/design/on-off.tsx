import { StyleSheet, Switch, View } from "react-native";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** Something that is on or off, on its own line. */
export function OnOff({ title, detail, value, onChange }: { title: string; /** What it does, under it. */ detail?: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={[styles.line, !!detail && styles.high]}>
      <View style={styles.title}>
        <Words kind={detail ? "strong" : "body"}>{title}</Words>
        {detail && (
          <Words kind="small" quiet>
            {detail}
          </Words>
        )}
      </View>
      {/* On an iPhone, React Native puts it at the top of its line. */}
      <Switch accessibilityLabel={title} accessibilityHint={detail} value={value} onValueChange={onChange} trackColor={{ true: colors.purple }} style={styles.switch} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 54, paddingHorizontal: SIDE },
  high: { minHeight: 66, paddingVertical: 10 },
  title: { flex: 1, minWidth: 0 },
  switch: { alignSelf: "center" },
});
