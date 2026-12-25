import { playlistsQuery, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Over } from "@/pages/over";
import { recordsAmong, Wall } from "@/records/hung";

/** All my records, the rarest first. */
export default function MyRecords() {
  const router = useRouter();
  const { data: me } = useMe();
  const { data: playlists } = useQuery(playlistsQuery);
  const all = useMemo(() => recordsAmong((playlists ?? []).filter((p) => p.role !== "viewer")), [playlists]);
  return (
    <Over title="My records">
      <Wall all={all} skin={me?.record_skin} onOpen={({ playlist_id: id }) => router.push({ pathname: "/record/[id]", params: { id } })} />
    </Over>
  );
}
