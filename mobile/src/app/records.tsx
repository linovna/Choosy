import { t } from "@choosy/shared/i18n";
import { playlistsQuery, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useCallback, useMemo } from "react";
import { Missing } from "@/design/missing";
import { recordsAmong, Walls, type Ranked } from "@/records/hung";

/** All my records, the rarest first. */
export default function MyRecords() {
  const router = useRouter();
  const { data: me } = useMe();
  const asked = useQuery(playlistsQuery);
  const playlists = asked.data;
  const all = useMemo(() => recordsAmong((playlists ?? []).filter((p) => p.role !== "viewer")), [playlists]);
  const open = useCallback(({ playlist_id: id }: Pick<Ranked, "playlist_id">) => router.push({ pathname: "/record/[id]", params: { id } }), [router]);
  return <Walls title={t("My records")} all={all} skin={me?.record_skin} onOpen={open} none={playlists ? undefined : <Missing of={[asked]} />} />;
}
