import { t } from "@choosy/shared/i18n";
import { profileQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo } from "react";
import { Missing } from "@/design/missing";
import { Over } from "@/pages/over";
import { useTheirMusic } from "@/people/their-music";
import { recordsAmong, Walls, type Ranked } from "@/records/hung";

/** All the records of someone, the rarest first. */
export default function TheirRecords() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  const asked = useQuery(profileQuery(code));
  const profile = asked.data;
  const music = useTheirMusic(code, true);
  const all = useMemo(() => recordsAmong(music ?? []), [music]);
  const open = useCallback(({ playlist_id: id }: Pick<Ranked, "playlist_id">) => router.push({ pathname: "/record/[id]", params: { id } }), [router]);
  if (!profile || !music) return <Over><Missing of={[asked]} /></Over>;
  const { username, record_skin } = profile.user;
  return <Walls title={t(username.endsWith("s") ? "{name}’ records" : "{name}’s records", { name: username })} all={all} skin={record_skin} onOpen={open} />;
}
