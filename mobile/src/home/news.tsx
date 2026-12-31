import { sayNews, type HomeNews } from "@choosy/shared/home-news";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Badge } from "@/design/badge";
import { Cover } from "@/design/cover";
import { Faces } from "@/design/face";
import { Icon } from "@/design/icon";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useAnswer } from "@/invite/asked";
import { SkinPictures, useOpenNew } from "@/records/new-skins";

/** Someone waits for me, or I won something, in one line: the only one, above the rest. `isMarked`: with the dot that led here, to know what it is about. */
export function News({ news, onOpen, isMarked = false }: { news: HomeNews; onOpen?: () => void; isMarked?: boolean }) {
  const router = useRouter();
  const ask = useAnswer(news.kind === "ask" ? news.latest : undefined);
  const openNew = useOpenNew();
  const { title, detail } = sayNews(news);
  const open = () => {
    onOpen?.();
    if (news.kind === "skin") openNew(news.names);
    else if (news.kind === "answer") {
      const { token, people } = news.latest;
      if (people[0]) router.push({ pathname: "/reveal/[token]", params: { token, person: people[0].user_id } });
    } else if (news.kind === "request") {
      const [person, ...others] = news.people;
      router.push(others.length > 0 || !person ? "/requests" : { pathname: "/person/[code]", params: { code: person.code } });
    } else if (news.kind === "invite") router.push(news.count > 1 ? "/group-invites" : { pathname: "/group/[code]", params: { code: news.latest.group.code } });
    else if (news.count > 1) router.push("/asks");
    else ask?.answer();
  };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={detail ? `${title}. ${detail}` : title} onPress={open} style={({ pressed }) => [styles.line, pressed && styles.pressed]}>
      <View>
        {news.kind === "skin" ? <SkinPictures names={news.names} size={44} /> : <Faces people={news.people.slice(0, 3)} size={44} />}
        {isMarked && <Badge count={news.kind === "skin" ? news.names.length : news.people.length} at={{ top: -4, right: -4, left: "auto" }} />}
      </View>
      <View style={styles.words}>
        <Words kind="strong" numberOfLines={1}>
          {title}
        </Words>
        {detail && (
          <Words kind="small" quiet numberOfLines={1}>
            {detail}
          </Words>
        )}
      </View>
      {news.picture && <Cover url={news.picture} size={44} />}
      <Icon name="next" size={20} color={colors.quiet} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Between the rings and the first heading, as far from one as from the other: the part that follows brings its own room.
  line: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 30, marginBottom: -18, paddingVertical: 8, paddingHorizontal: SIDE },
  pressed: { backgroundColor: colors.card },
  words: { flex: 1, minWidth: 0 },
});
