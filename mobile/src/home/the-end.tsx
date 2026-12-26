import { MOODS, type Mood } from "@choosy/shared/mascot";
import { useMe } from "@choosy/shared/queries";
import { useRef } from "react";
import { StyleSheet, View } from "react-native";
import { feel } from "@/device/feel";
import { Eyes, type EyesHandle } from "@/mascot/eyes";

/** Every mood once, in an order of its own, before any comes back. */
export function moodsInTurn(random = Math.random) {
  let left: Mood[] = [];
  let last: Mood | undefined;
  return () => {
    if (left.length === 0) left = MOODS.filter((mood) => mood !== last);
    [last] = left.splice(Math.floor(random() * left.length), 1);
    return last!;
  };
}

/** The end of Home: the eyes one wears, that play another mood with each touch. Nothing says so: it is there to be found. */
export function TheEnd({ isSeen }: { isSeen: boolean }) {
  const { data: me } = useMe();
  const eyes = useRef<EyesHandle>(null);
  const next = useRef<() => Mood>(null);
  const play = () => {
    feel.touch();
    next.current ??= moodsInTurn();
    eyes.current?.play(next.current());
  };
  return (
    <View style={styles.end}>
      <Eyes ref={eyes} height={60} skin={me?.eyes_skin} life="calm" isAway={!isSeen} onTouch={play} />
    </View>
  );
}

const styles = StyleSheet.create({ end: { alignItems: "center", paddingTop: 64, paddingBottom: 20 } });
