import type { FriendActivity, Playlist } from "@choosy/shared/api";
import { plural, tn } from "@choosy/shared/format";
import { alikeOn } from "@choosy/shared/friends";
import { t } from "@choosy/shared/i18n";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View, type PressableProps } from "react-native";
import { Cover } from "@/design/cover";
import { Faces } from "@/design/face";
import { Held } from "@/design/held";
import type { Choice } from "@/design/menu";
import { Part } from "@/design/part";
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
    <Part title={t("From your friends")}>
      {lately.map(({ news, mine }) => (mine ? <OnMine key={news.playlist_id} news={news} mine={mine} /> : <ToDiscover key={news.playlist_id} news={news} onPutAway={() => onPutAway(news)} />))}
    </Part>
  );
}

/** I rank it too: a touch puts their ranking next to mine. */
function OnMine({ news, mine }: { news: FriendActivity; mine: Playlist }) {
  const router = useRouter();
  const friend = news.friends[0]!;
  const alike = alikeOn(news);
  return (
    <Line
      news={news}
      faces={[friend]}
      label={[t("{name} ranked {title}", { name: friend.username, title: news.title }), alike].filter(Boolean).join(", ")}
      onPressIn={() => ahead.ranking(mine.playlist_id)}
      onPress={() => router.push({ pathname: "/ranking/[id]", params: { id: mine.playlist_id, with: friend.user_id } })}
    >
      {alike ? `${friend.username} · ${alike}` : t("{name} ranked it", { name: friend.username })}
    </Line>
  );
}

/** A touch opens their ranking, where it can be heard and ranked too. */
function ToDiscover({ news, onPutAway }: { news: FriendActivity; onPutAway: () => void }) {
  const { title, artist, friends, nb_friends } = news;
  const { username: name } = friends[0]!;
  const who = nb_friends > 1 ? tn(nb_friends, "{n} friend ranked it", "{n} friends ranked it") : t("{name} ranked it", { name });
  return (
    <Held href={`/ranking/${news.playlist_id}`} choices={[notInterested(onPutAway)]} title={artist ? `${title}, ${artist}` : title}>
      <Line news={news} faces={friends.slice(0, 3)} label={t("New to you, {title}. {who}", { title, who })}>
        <Words kind="small" style={styles.new}>
          {t("New to you")}
        </Words>
        {` · ${nb_friends > 1 ? plural(nb_friends, "friend") : name}`}
      </Line>
    </Held>
  );
}

interface LineProps extends Omit<PressableProps, "children" | "style"> {
  news: FriendActivity;
  faces: FriendActivity["friends"];
  label: string;
  /** Under the title. */
  children: ReactNode;
}

/** The same for all of them: the music, then who ranked it at the end. What differs is only said. */
function Line({ news: { title, picture_med }, faces, label, children, ...touch }: LineProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} {...touch} style={({ pressed }) => [styles.line, pressed && styles.pressed]}>
      <Cover url={picture_med} size={60} corner={6} />
      <View style={styles.words}>
        <Words kind="strong" numberOfLines={1}>
          {title}
        </Words>
        <Words kind="small" quiet numberOfLines={1}>
          {children}
        </Words>
      </View>
      <Faces people={faces} size={34} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 7, paddingHorizontal: SIDE },
  pressed: { backgroundColor: colors.card },
  words: { flex: 1, minWidth: 0, gap: 2 },
  new: { fontWeight: "600", color: colors.lilac },
});
