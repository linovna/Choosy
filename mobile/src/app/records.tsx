import { playlistsQuery, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Missing } from "@/design/missing";
import { Over } from "@/pages/over";
import { recordsAmong, Wall } from "@/records/hung";

/** All my records, the rarest first. */
export default function MyRecords() {
  const router = useRouter();
  const { data: me } = useMe();
  const asked = useQuery(playlistsQuery);
  const playlists = asked.data;
  const all = useMemo(() => recordsAmong((playlists ?? []).filter((p) => p.role !== "viewer")), [playlists]);
  return (
    <Over title="My records">
      {!playlists && <Missing of={[asked]} />}
      <Wall all={all} skin={me?.record_skin} onOpen={({ playlist_id: id }) => router.push({ pathname: "/record/[id]", params: { id } })} />
    </Over>
  );
}
