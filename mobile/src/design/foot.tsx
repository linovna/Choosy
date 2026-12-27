import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Fade } from "@/design/fade";
import { useInRoom } from "@/design/room";
import { SIDE } from "@/design/theme";

/** What a list keeps free under its end, above what the phone keeps for itself. */
export const FOOT = 104;

/** The one thing to do, under the thumb, over a list that goes behind it. */
export function Foot({ children }: { children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  const inRoom = useInRoom();
  return (
    <View pointerEvents="box-none" style={[styles.foot, { paddingBottom: Math.max(bottom - 8, 16) }]}>
      <Fade from={0.45} to={0} />
      <View pointerEvents="box-none" style={[styles.inside, inRoom]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({ foot: { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: 30 }, inside: { paddingHorizontal: SIDE } });
