import type { GroupCard } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Cover } from "@/design/cover";
import { Faces } from "@/design/face";
import { Icon } from "@/design/icon";
import { Row } from "@/design/row";
import { colors } from "@/design/theme";

/** The cover of the music it is about; for a group about all music, people. */
export function GroupPicture({ music, size }: { music: GroupCard["music"]; size: number }) {
  if (music) return <Cover url={size > 90 ? (music.picture_big ?? music.picture_med) : music.picture_med} size={size} corner={size > 90 ? 6 : 4} />;
  return (
    <View style={[styles.people, { width: size, height: size, borderRadius: size * 0.16 }]}>
      <Icon name="people" size={size * 0.5} />
    </View>
  );
}

/** A group in a list. `size`: of the pictures around it. */
export function GroupRow({ group, size = 54 }: { group: GroupCard; size?: number }) {
  const router = useRouter();
  const { code, name, music, people, nb_people } = group;
  return (
    <Row
      before={<GroupPicture music={music} size={size} />}
      title={name}
      detail={[plural(nb_people, "member"), music?.title].filter(Boolean).join(", ")}
      after={<Faces people={people.slice(0, 3)} size={30} />}
      onPress={() => router.push({ pathname: "/group/[code]", params: { code } })}
    />
  );
}

const styles = StyleSheet.create({ people: { alignItems: "center", justifyContent: "center", backgroundColor: colors.raised } });
