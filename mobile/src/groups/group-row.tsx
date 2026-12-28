import type { GroupCard } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { useRouter } from "expo-router";
import { Circle } from "@/design/face";
import { Row } from "@/design/row";

/** A group in a list. `size`: of its faces. */
export function GroupRow({ group, size = 54 }: { group: GroupCard; size?: number }) {
  const router = useRouter();
  const { code, name, people, nb_people } = group;
  return (
    <Row
      before={<Circle people={people} size={size} />}
      title={name}
      detail={plural(nb_people, "member")}
      onPress={() => router.push({ pathname: "/group/[code]", params: { code } })}
    />
  );
}
