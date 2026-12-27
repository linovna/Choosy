import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** What a sheet asks: its name, a few fields, and one button. */
export function FormSheet({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.sheet}>
      <Words kind="heading">{title}</Words>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ sheet: { padding: SIDE, paddingTop: 34, paddingBottom: 6, gap: 16 } });
