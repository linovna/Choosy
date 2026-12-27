import type { GroupCard } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { useRouter } from "expo-router";
import { Cover } from "@/design/cover";
import { Circle, Faces } from "@/design/face";
import { Row } from "@/design/row";

/** The cover of the music it is about; for a group about all music, its faces. */
export function GroupPicture({ group: { music, people }, size }: { group: Pick<GroupCard, "music" | "people">; size: number }) {
  if (music) return <Cover url={size > 90 ? (music.picture_big ?? music.picture_med) : music.picture_med} size={size} corner={size > 90 ? 6 : 4} />;
  return <Circle people={people} size={size} />;
}

/** A group in a list. `size`: of the pictures around it. */
export function GroupRow({ group, size = 54 }: { group: GroupCard; size?: number }) {
  const router = useRouter();
  const { code, name, music, people, nb_people } = group;
  return (
    <Row
      before={<GroupPicture group={group} size={size} />}
      title={name}
      detail={[plural(nb_people, "member"), music?.title].filter(Boolean).join(", ")}
      after={music && <Faces people={people.slice(0, 3)} size={30} />}
      onPress={() => router.push({ pathname: "/group/[code]", params: { code } })}
    />
  );
}
