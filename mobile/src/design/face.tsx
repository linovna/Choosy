import type { Person } from "@choosy/shared/api";
import { designOf, PALETTES, pathsOf, SIDE } from "@choosy/shared/pixel-avatar";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { colors } from "@/design/theme";

type Someone = Pick<Person, "user_id" | "avatar_design">;

/** The drawing of someone. Their name is written next to it. `corner`: that of a circle, unless told otherwise. */
export function Face({ person, size, corner = size / 2 }: { person: Someone; size: number; corner?: number }) {
  return (
    <View style={[styles.face, { width: size, height: size, borderRadius: corner }]}>
      <Drawing user_id={person.user_id} avatar_design={person.avatar_design} size={size} />
    </View>
  );
}

function Drawing({ user_id, avatar_design, size }: Pick<Person, "user_id" | "avatar_design"> & { size: number }) {
  const { ground, paths } = useMemo(() => {
    const design = designOf({ user_id, avatar_design });
    return { ground: PALETTES[design.palette][0], paths: pathsOf(design) };
  }, [user_id, avatar_design]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${SIDE} ${SIDE}`} style={{ backgroundColor: ground }}>
      {paths.map(({ color, d }) => (
        <Path key={color} fill={color} d={d} />
      ))}
    </Svg>
  );
}

/** Several people, each a little over the one before. */
export function Faces({ people, size, around = colors.page }: { people: Someone[]; size: number; around?: string }) {
  return (
    <View style={styles.several}>
      {people.map((person, i) => (
        <View key={person.user_id} style={[{ borderRadius: size, borderWidth: 2, borderColor: around }, i > 0 && { marginLeft: -size * 0.3 }]}>
          <Face person={person} size={size} />
        </View>
      ))}
    </View>
  );
}

/** Between two of the faces of a group. */
const SEAM = 2;

/** A group: up to four faces, in one circle that they share. */
export function Circle({ people, size }: { people: Someone[]; size: number }) {
  const half = (size - SEAM) / 2;
  const shown = people.slice(0, 4);
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]}>
      {shown.map((person, i) => {
        // Two share it by the middle; of three, the first one has a whole side.
        const isTall = shown.length < 3 || (shown.length === 3 && i === 0);
        const [width, height] = [shown.length === 1 ? size : half, isTall ? size : half];
        return (
          <View key={person.user_id} style={[styles.part, { width, height }]}>
            <Face person={person} size={Math.max(width, height)} corner={0} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { flexDirection: "column", flexWrap: "wrap", gap: SEAM, overflow: "hidden" },
  part: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  face: { overflow: "hidden", backgroundColor: colors.raised },
  several: { flexDirection: "row" },
});
