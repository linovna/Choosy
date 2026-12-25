import type { FriendActivity, Playlist } from "@choosy/shared/api";
import { useRouter } from "expo-router";
import { Cover } from "@/design/cover";
import { Face } from "@/design/face";
import { Part } from "@/design/part";
import { Row } from "@/design/row";
import { ahead } from "@/device/ahead";

/** Two people who answer at random agree at a half: below, the figure is no news. */
const ALIKE = 0.6;

/** What friends just ranked among what I rank: a touch puts their ranking next to mine. */
export function FromFriends({ lately, playlists }: { lately: FriendActivity[]; playlists: Playlist[] }) {
  const router = useRouter();
  const lines = lately.flatMap((news) => {
    const mine = playlists.find((p) => p.kind === news.kind && p.deezer_id === news.deezer_id && p.nb_members === 0);
    const [friend] = news.friends;
    return mine && friend ? [{ news, mine, friend }] : [];
  });
  if (lines.length === 0) return null;
  return (
    <Part title="New from your friends">
      {lines.slice(0, 3).map(({ news, mine, friend }) => (
        <Row
          key={news.playlist_id}
          before={<Face person={friend} size={48} />}
          title={`${friend.username} ranked ${news.title}`}
          detail={news.compatibility != null && news.compatibility >= ALIKE ? `${Math.round(news.compatibility * 100)}% alike on it` : (news.artist ?? undefined)}
          after={<Cover url={news.picture_med} size={48} />}
          onPressIn={() => ahead.ranking(mine.playlist_id)}
          onPress={() => router.push({ pathname: "/ranking/[id]", params: { id: mine.playlist_id, with: friend.user_id } })}
        />
      ))}
    </Part>
  );
}
