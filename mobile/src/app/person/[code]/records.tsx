import { profileQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo } from "react";
import { ActivityIndicator } from "react-native";
import { colors } from "@/design/theme";
import { Over } from "@/pages/over";
import { useTheirMusic } from "@/people/their-music";
import { recordsAmong, Wall } from "@/records/hung";

/** All the records of someone, the rarest first. */
export default function TheirRecords() {
  const { code } = useLocalSearchParams<"/person/[code]/records">();
  const router = useRouter();
  const { data: profile } = useQuery(profileQuery(code));
  const music = useTheirMusic(code, true);
  const all = useMemo(() => recordsAmong(music ?? []), [music]);
  if (!profile || !music) return <Over>{<ActivityIndicator color={colors.text} />}</Over>;
  const { username, record_skin } = profile.user;
  return (
    <Over title={`${username}${username.endsWith("s") ? "’" : "’s"} records`}>
      <Wall all={all} skin={record_skin} onOpen={({ playlist_id: id }) => router.push({ pathname: "/record/[id]", params: { id } })} />
    </Over>
  );
}
