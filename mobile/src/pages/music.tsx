import { plural } from "@choosy/shared/format";
import { playlistsQuery } from "@choosy/shared/queries";
import { recordOf } from "@choosy/shared/ranking";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Cover } from "@/design/cover";
import { Bar } from "@/design/progress";
import { Row } from "@/design/row";
import { Page } from "@/pages/page";

export function Music() {
  const { data: playlists = [], refetch, isRefetching } = useQuery(playlistsQuery);
  const router = useRouter();
  return (
    <Page title="Music" onRefresh={refetch} isRefreshing={isRefetching}>
      {playlists.map((playlist) => {
        const { record, progress } = recordOf(playlist);
        return (
          <Row
            key={playlist.playlist_id}
            before={<Cover url={playlist.picture_med} size={50} corner={4} />}
            title={playlist.title}
            detail={playlist.artist ?? plural(playlist.nb_tracks, "song")}
            onPress={() => router.push({ pathname: "/duel/[id]", params: { id: playlist.playlist_id } })}
            under={progress > 0 && <Bar record={record} done={progress} width={128} />}
          />
        );
      })}
    </Page>
  );
}
