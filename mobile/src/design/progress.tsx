import type { RecordName } from "@choosy/shared/api";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { colors, metalOf } from "@/design/theme";

interface ProgressProps {
  /** The record one has, which gives the colour. */
  record: RecordName | undefined;
  /** How far the next one is, from 0 to 1. */
  done: number;
}

/** What is said next to it is read instead. */
const silent = { accessible: false, importantForAccessibility: "no-hide-descendants" } as const;

export function Bar({ record, done, width }: ProgressProps & { width?: number }) {
  return (
    <View {...silent} style={[styles.bar, width !== undefined && { width }]}>
      <View style={[styles.full, { width: `${done * 100}%`, backgroundColor: metalOf(record) }]} />
    </View>
  );
}

/** A ring that fills up, around a round picture. */
export function Ring({ record, done, size, thickness = 4, children }: ProgressProps & { size: number; thickness?: number; children?: ReactNode }) {
  const radius = (size - thickness) / 2;
  const length = 2 * Math.PI * radius;
  const circle = { cx: size / 2, cy: size / 2, r: radius, strokeWidth: thickness, fill: "none" };
  return (
    <View style={[styles.ring, { width: size, height: size }]}>
      <Svg {...silent} width={size} height={size} style={styles.around}>
        <Circle {...circle} stroke={colors.empty} />
        {done > 0 && <Circle {...circle} stroke={metalOf(record)} strokeLinecap="round" strokeDasharray={[length * done, length]} />}
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.empty, overflow: "hidden" },
  full: { height: "100%", borderRadius: 2 },
  ring: { alignItems: "center", justifyContent: "center" },
  // It starts from the top.
  around: { position: "absolute", transform: [{ rotate: "-90deg" }] },
});
