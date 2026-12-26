import { plural } from "@choosy/shared/format";
import { albumPeopleQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Face } from "@/design/face";
import { Missing } from "@/design/missing";
import { Row } from "@/design/row";
import { ahead } from "@/device/ahead";
import { Over } from "@/pages/over";

/** Who ranks an album in public, friends or not: each leads to their ranking. */
export default function WhoRanksIt() {
  const router = useRouter();
  const asked = useQuery(albumPeopleQuery(Number(useLocalSearchParams<{ id: string }>().id)));
  return (
    <Over title="Who ranks it">
      {!asked.data?.length ? (
        <Missing of={[asked]} none="Nobody else yet" />
      ) : (
        asked.data.map((person) => (
          <Row
            key={person.user_id}
            before={<Face person={person} size={46} />}
            title={person.username}
            detail={plural(person.nb_comparisons, "duel")}
            onPressIn={() => ahead.ranking(person.playlist_id)}
            onPress={() => router.push({ pathname: "/ranking/[id]", params: { id: person.playlist_id } })}
          />
        ))
      )}
    </Over>
  );
}
