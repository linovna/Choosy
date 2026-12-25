import type { Person } from "@choosy/shared/api";
import { playlistsQuery, useAsks } from "@choosy/shared/queries";
import { PODIUM_FROM } from "@choosy/shared/ranking";
import { useQuery } from "@tanstack/react-query";
import { Cover } from "@/design/cover";
import { Row } from "@/design/row";
import { AskToRank } from "@/invite/ask-friend";
import { further } from "@/people/challenge";
import type { Theirs } from "@/people/their-music";

/** The album I ranked best among those this friend does not rank, or the one I already asked them for. */
export function AskThem({ person, music }: { person: Person; music: Theirs[] }) {
  const { data: mine } = useQuery(playlistsQuery);
  const asks = useAsks();
  if (!mine || !asks) return null;
  const theirs = new Set(music.filter((p) => p.kind === "album").map((p) => p.deezer_id));
  const asked = new Set(asks.sent.filter((a) => a.user_id === person.user_id).map((a) => a.playlist_id));
  const albums = mine.filter((p) => p.kind === "album" && p.role === "owner" && p.placement_progress >= PODIUM_FROM && !theirs.has(p.deezer_id)).sort(further);
  const album = albums.find((p) => asked.has(p.playlist_id)) ?? albums[0];
  if (!album) return null;
  return (
    <Row
      before={<Cover url={album.picture_med} size={54} />}
      title={`Would ${person.username} agree?`}
      detail={`You ranked ${album.title}`}
      after={<AskToRank friend={person} id={album.playlist_id} title={album.title} />}
    />
  );
}
