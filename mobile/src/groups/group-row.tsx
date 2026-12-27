import type { GroupCard } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { useRouter } from "expo-router";
import { Cover } from "@/design/cover";
import { Circle } from "@/design/face";
import { Row } from "@/design/row";

/** A group in a list. `size`: of its faces. The cover of the music it is about, if it is about one, is at the end of the line. */
export function GroupRow({ group, size = 54 }: { group: GroupCard; size?: number }) {
  const router = useRouter();
  const { code, name, music, people, nb_people } = group;
  return (
    <Row
      before={<Circle people={people} size={size} />}
      title={name}
      detail={[plural(nb_people, "member"), music?.title].filter(Boolean).join(", ")}
      after={music && <Cover url={music.picture_med} size={size - 6} />}
      onPress={() => router.push({ pathname: "/group/[code]", params: { code } })}
    />
  );
}
