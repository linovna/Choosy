import type { InviteNews, User } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Cover } from "@/design/cover";
import { Pair } from "@/design/pair";
import { Part, Pill, Tile } from "@/design/part";
import { Words } from "@/design/words";

/** Someone answered my link: how much we agree waits to be seen. One at a time, the latest first. */
export function Answered({ news: [latest], me }: { news: InviteNews[]; me: User }) {
  const router = useRouter();
  const person = latest?.people[0];
  if (!latest || !person) return null;
  return (
    <Part title={t("{name} answered you", { name: person.username })}>
      <Tile
        url={latest.picture_med}
        accessibilityLabel={t("Do you hear the same thing on {title}? Reveal", { title: latest.title })}
        onPress={() => router.push({ pathname: "/reveal/[token]", params: { token: latest.token, person: person.user_id } })}
        style={styles.tile}
      >
        <View style={styles.of}>
          <Cover url={latest.picture_med} size={112} corner={6} />
          <View style={styles.pair}>
            <Pair people={[person, me]} size={46} />
          </View>
        </View>
        <View style={styles.words}>
          <Words kind="strong" style={styles.question}>
            {t("Do you hear the same thing?")}
          </Words>
          <Pill title={t("Reveal")} />
        </View>
      </Tile>
    </Part>
  );
}

const styles = StyleSheet.create({
  tile: { flexDirection: "row", alignItems: "center", gap: 20, padding: 20 },
  of: { width: 112, paddingBottom: 18 },
  pair: { position: "absolute", bottom: 0, alignSelf: "center" },
  words: { flex: 1, gap: 14 },
  question: { fontSize: 20, lineHeight: 25 },
});
