import type { FriendActivity, Playlist } from "@choosy/shared/api";
import { tn } from "@choosy/shared/format";
import { alikeOn } from "@choosy/shared/friends";
import { t } from "@choosy/shared/i18n";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Cover } from "@/design/cover";
import { Face, Faces } from "@/design/face";
import { Held } from "@/design/held";
import type { Choice } from "@/design/menu";
import { Part } from "@/design/part";
import { Row } from "@/design/row";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { ahead } from "@/device/ahead";
import type { useDismiss } from "@/people/put-away";

/** What to do with something that is only suggested, held under the finger. */
export const notInterested = (onPress: () => void): Choice => ({ title: t("Not interested"), symbol: "eye.slash", onPress });

const SHOWN = 3;

export interface News {
  news: FriendActivity;
  /** Mine, when I rank it too. */
  mine: Playlist | undefined;
}

/** What friends just ranked, the latest first: what I rank too, and what I could discover. */
export const newsAmong = (lately: FriendActivity[], playlists: Playlist[], isAway: ReturnType<typeof useDismiss>["isAway"]): News[] =>
  lately
    .map((news) => ({ news, mine: playlists.find((p) => p.kind === news.kind && p.deezer_id === news.deezer_id) }))
    .filter(({ news, mine }) => news.friends.length > 0 && (mine || !isAway(news.kind, news.deezer_id)))
    .slice(0, SHOWN);

export function FromFriends({ lately, onPutAway }: { lately: News[]; onPutAway: (news: FriendActivity) => void }) {
  if (lately.length === 0) return null;
  return (
    <Part title={t("New from your friends")}>
      {lately.map(({ news, mine }) => (mine ? <OnMine key={news.playlist_id} news={news} mine={mine} /> : <ToDiscover key={news.playlist_id} news={news} onPutAway={() => onPutAway(news)} />))}
    </Part>
  );
}

/** Their face first, since I know the music: a touch puts their ranking next to mine. */
function OnMine({ news, mine }: { news: FriendActivity; mine: Playlist }) {
  const router = useRouter();
  const friend = news.friends[0]!;
  return (
    <Row
      before={<Face person={friend} size={48} />}
      title={t("{name} ranked {title}", { name: friend.username, title: news.title })}
      detail={alikeOn(news) ?? news.artist ?? undefined}
      after={<Cover url={news.picture_med} size={48} />}
      onPressIn={() => ahead.ranking(mine.playlist_id)}
      onPress={() => router.push({ pathname: "/ranking/[id]", params: { id: mine.playlist_id, with: friend.user_id } })}
    />
  );
}

/** The music first, larger: a touch opens their ranking, where it can be heard and ranked too. */
function ToDiscover({ news, onPutAway }: { news: FriendActivity; onPutAway: () => void }) {
  const { title, artist, friends, nb_friends } = news;
  const who = nb_friends > 1 ? tn(nb_friends, "{n} friend ranked it", "{n} friends ranked it") : t("{name} ranked it", { name: friends[0]!.username });
  return (
    <Held href={`/ranking/${news.playlist_id}`} choices={[notInterested(onPutAway)]} title={artist ? `${title}, ${artist}` : title}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("New to you, {title}. {who}", { title, who })} style={({ pressed }) => [styles.line, pressed && styles.pressed]}>
        <Cover url={news.picture_big ?? news.picture_med} size={76} corner={6} />
        <View style={styles.words}>
          <Words kind="small" style={styles.new}>
            {t("New to you")}
          </Words>
          <Words kind="strong" numberOfLines={1}>
            {title}
          </Words>
          <Words kind="small" quiet numberOfLines={1}>
            {who}
          </Words>
        </View>
        <Faces people={friends.slice(0, 3)} size={32} />
      </Pressable>
    </Held>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 8, paddingHorizontal: SIDE },
  pressed: { backgroundColor: colors.card },
  words: { flex: 1, minWidth: 0 },
  new: { fontWeight: "600", color: colors.lilac },
});
