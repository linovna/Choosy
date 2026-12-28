import type { ComparedTrack, Compatibility, Person } from "@choosy/shared/api";
import { verdict } from "@choosy/shared/compatibility";
import { percent } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { useMe } from "@choosy/shared/queries";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, LinearTransition } from "react-native-reanimated";
import { Icon } from "@/design/icon";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { coloursOf } from "@/people/colours";
import { ComparedSong } from "@/ranking/compared-song";

/** Of each list, once they are asked for. */
const MANY = 4;
/** Under it, what divides us says more than what we both love. */
const HARDLY = 0.58;

/** Do we hear the same thing? The figure, what it feels like, and the songs that say why. */
export function Together({ person, compatibility: { score, both_love, disagreements } }: { person: Person; compatibility: Compatibility }) {
  const [isLong, setLong] = useState(false);
  const { data: me } = useMe();
  // Mine, then theirs the other way round: the vivid ones meet in the middle.
  const both = [...(me ? coloursOf(me) : []), ...coloursOf(person).reverse()];
  const parts = [
    { title: t("You both love"), songs: both_love },
    { title: t("You disagree on"), songs: disagreements },
  ].filter(({ songs }) => songs.length > 0);
  if (score < HARDLY) parts.reverse();
  const hasMore = parts.some(({ songs }) => songs.length > 1);
  return (
    <Animated.View layout={LinearTransition.duration(260)} style={styles.card} accessibilityLabel={t("You and {name}", { name: person.username })}>
      <View style={[StyleSheet.absoluteFill, styles.colours, { experimental_backgroundImage: `linear-gradient(120deg, ${both.join(", ")})` }]} />
      <View style={styles.much} accessible accessibilityLabel={`${t("{share} the same taste", { share: percent(score) })}. ${verdict(score)}`}>
        <Words kind="title" maxFontSizeMultiplier={1.1} style={styles.figure}>
          {percent(score)}
        </Words>
        <Words kind="heading" style={styles.feels}>
          {verdict(score)}
        </Words>
      </View>
      {parts.map(({ title, songs }) => (
        <Songs key={title} title={title} songs={songs.slice(0, isLong ? MANY : 1)} name={person.username} />
      ))}
      {hasMore ? (
        <Pressable accessibilityRole="button" onPress={() => setLong(!isLong)} style={({ pressed }) => [styles.rest, pressed && styles.pressed]}>
          <Words style={styles.restWords}>{isLong ? t("Fewer songs") : t("More songs")}</Words>
          <View style={isLong && styles.turned}>
            <Icon name="down" size={20} />
          </View>
        </Pressable>
      ) : (
        <View style={styles.end} />
      )}
    </Animated.View>
  );
}

function Songs({ title, songs, name }: { title: string; songs: ComparedTrack[]; name: string }) {
  return (
    <View style={styles.part}>
      <Words accessibilityRole="header" style={styles.title}>
        {title}
      </Words>
      {songs.map((song) => (
        <Animated.View key={song.track.track_id} entering={FadeIn.duration(220)}>
          <ComparedSong song={song} name={name} />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  colours: { opacity: 0.55 },
  card: { marginTop: 22, marginHorizontal: 16, paddingTop: 18, borderRadius: 26, overflow: "hidden", backgroundColor: colors.card },
  much: { flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 18, paddingBottom: 6 },
  figure: { fontSize: 56, lineHeight: 60, letterSpacing: -2.5 },
  feels: { flex: 1, fontSize: 21, lineHeight: 25, letterSpacing: -0.4 },
  part: { paddingTop: 12, paddingHorizontal: 18 },
  title: { fontSize: 15, lineHeight: 20, fontWeight: "600", paddingBottom: 2 },
  rest: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 54, marginTop: 2 },
  restWords: { fontSize: 15.5, fontWeight: "600" },
  pressed: { opacity: 0.6 },
  turned: { transform: [{ rotate: "180deg" }] },
  end: { height: 14 },
});
