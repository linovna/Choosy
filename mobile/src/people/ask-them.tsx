import type { Person } from "@choosy/shared/api";
import { albumToAsk } from "@choosy/shared/friends";
import { playlistsQuery, useAsks } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { Cover } from "@/design/cover";
import { Row } from "@/design/row";
import { AskToRank } from "@/invite/ask-friend";
import type { Theirs } from "@/people/their-music";

/** The album I ranked best among those this friend does not rank, or the one I already asked them for. */
export function AskThem({ person, music }: { person: Person; music: Theirs[] }) {
  const { data: mine } = useQuery(playlistsQuery);
  const asks = useAsks();
  const album = mine && asks && albumToAsk(person, music, mine, asks.sent);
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
