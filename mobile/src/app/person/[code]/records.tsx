import { profileQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo } from "react";
import { Missing } from "@/design/missing";
import { Over } from "@/pages/over";
import { useTheirMusic } from "@/people/their-music";
import { recordsAmong, Wall } from "@/records/hung";

/** All the records of someone, the rarest first. */
export default function TheirRecords() {
  const { code } = useLocalSearchParams<"/person/[code]/records">();
  const router = useRouter();
  const asked = useQuery(profileQuery(code));
  const profile = asked.data;
  const music = useTheirMusic(code, true);
  const all = useMemo(() => recordsAmong(music ?? []), [music]);
  if (!profile || !music) return <Over><Missing of={[asked]} /></Over>;
  const { username, record_skin } = profile.user;
  return (
    <Over title={`${username}${username.endsWith("s") ? "’" : "’s"} records`}>
      <Wall all={all} skin={record_skin} onOpen={({ playlist_id: id }) => router.push({ pathname: "/record/[id]", params: { id } })} />
    </Over>
  );
}
