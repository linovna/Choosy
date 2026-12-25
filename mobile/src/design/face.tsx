import type { Person } from "@choosy/shared/api";
import { designOf, PALETTES, pathsOf, SIDE } from "@choosy/shared/pixel-avatar";
import { Image } from "expo-image";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { colors } from "@/design/theme";
import { pictureAt } from "@/device/site";

type Someone = Pick<Person, "user_id" | "avatar_url" | "avatar_design">;

/** The photo of someone, or their drawing. Their name is written next to it. */
export function Face({ person, size }: { person: Someone; size: number }) {
  const [broken, setBroken] = useState<string | null>(null);
  const { user_id, avatar_design, avatar_url: photo } = person;
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (photo && photo !== broken) return <Image source={pictureAt(photo)} onError={() => setBroken(photo)} style={[styles.face, round]} accessible={false} />;
  return (
    <View style={[styles.face, round]}>
      <Drawing user_id={user_id} avatar_design={avatar_design} size={size} />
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

const styles = StyleSheet.create({
  face: { overflow: "hidden", backgroundColor: colors.raised },
  several: { flexDirection: "row" },
});
