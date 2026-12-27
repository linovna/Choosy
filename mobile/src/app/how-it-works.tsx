import { MIX_DUELS } from "@choosy/shared/mix";
import { duelsForRecords, RULES } from "@choosy/shared/rules";
import type { ReactNode } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Part } from "@/design/part";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { SITE } from "@/device/site";
import { Over } from "@/pages/over";
import { nameOf } from "@/records/names";
import { Record } from "@/records/record";

/** For the example: an album of an ordinary length. */
const SONGS = 12;

/**
 * Where the ratings, the duels and the records come from, in a few words. The site has the details and the formulas. The rules are in
 * docs/ranking-rules.md and docs/social-rules.md: a change there changes this page too.
 */
export default function HowItWorks() {
  return (
    <Over title="How it works">
      <Said title="Your answers">
        <Words>You never give a song a mark. You only say which of two you prefer.</Words>
        <View style={styles.card}>
          <Answer name="A swipe">This song goes above the other.</Answer>
          <Answer name="A longer swipe">It goes far above.</Answer>
          <Answer name="Equal">They are worth about the same.</Answer>
          <Answer name="Skip">You don’t know one of them. Nothing changes, and both stay away for {RULES.SKIP_REST} duels.</Answer>
        </View>
      </Said>
      <Said title="Ratings">
        <Words>Every song starts at {RULES.START_RATING}. The app looks for the ratings that best explain all your answers at once: your last duel counts as much as your first.</Words>
        <Words>The gap between two ratings says how likely you are to prefer one to the other.</Words>
      </Said>
      <Said title="Choice of the duels">
        <Words>Each duel is chosen to teach as much as possible: the song that has played least, against the one with the closest rating. One in {1 / RULES.SURPRISE_CHANCE} is a surprise.</Words>
        <Words>Hearing the same songs over and over is tiring, so a pause comes once each has played {RULES.DUELS_PER_DOSE} duels, or after {RULES.DUELS_BEFORE_PAUSE} duels of a long playlist. You can always keep going.</Words>
      </Said>
      <Said title="Records">
        <Words>A ranking wins a record once every one of its songs has played enough.</Words>
        <View style={styles.card}>
          {duelsForRecords(SONGS).map(({ name, rounds, duels }) => (
            <View key={name} accessible accessibilityLabel={`${nameOf(name)}: ${rounds} duels for each song, ${duels} in all for ${SONGS} songs`} style={styles.record}>
              <Record record={name} skin="classic" size={44} />
              <View style={styles.grows}>
                <Words kind="strong">{nameOf(name)}</Words>
                <Words kind="small" quiet>
                  {rounds} duels for each song
                </Words>
              </View>
              <View style={styles.many}>
                <Words kind="heading">{duels}</Words>
                <Words kind="small" quiet>
                  for {SONGS} songs
                </Words>
              </View>
            </View>
          ))}
        </View>
      </Said>
      <Said title="Everyone">
        <Words>The popularity of a song is how often someone taken at random prefers it to another song of the album, out of ten. 5 is as often as not, and a 10 is rare.</Words>
      </Said>
      <Said title="With friends">
        <Words>When friends and you have played enough on the same album or playlist, “Friends” puts all your duels together, and says who counts. Each has one voice: playing ten times more does not weigh ten times more.</Words>
        <Words>A ranking that is hidden, or of someone whose page nobody sees, never counts for the others.</Words>
        <Words>A group works the same way with whoever is in it, friends or not. Joining is agreeing to count there, even if nobody sees your page.</Words>
        <Words>How much you are the same is the chance that you would both pick the same of two songs. At 50%, your tastes have nothing to do with each other.</Words>
        <Words>Your friends see what you ranked lately, unless you hid it or nobody sees your page.</Words>
      </Said>
      <Said title="The mix">
        <Words>
          {MIX_DUELS} duels from everything you rank, each between two songs of the same album or playlist. Each answer counts there, as if you had opened it.
        </Words>
      </Said>
      <Said title="The final">
        <Words>A rating only means something inside its own album. So the songs that stand out most in your rankings meet in a final, and the first {RULES.FAVOURITES} are your favourites.</Words>
      </Said>
      <View style={styles.more}>
        <Button title="The details, on the site" kind="calm" onPress={() => void Linking.openURL(`${SITE}/how-it-works`)} />
      </View>
    </Over>
  );
}

function Said({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Part title={title}>
      <View style={styles.said}>{children}</View>
    </Part>
  );
}

function Answer({ name, children }: { name: string; children: ReactNode }) {
  return (
    <View accessible>
      <Words kind="strong">{name}</Words>
      <Words quiet>{children}</Words>
    </View>
  );
}

const styles = StyleSheet.create({
  said: { gap: 12, paddingHorizontal: SIDE },
  card: { gap: 16, padding: 20, borderRadius: 26, backgroundColor: colors.card },
  record: { flexDirection: "row", alignItems: "center", gap: 14 },
  grows: { flex: 1, minWidth: 0 },
  many: { alignItems: "flex-end" },
  more: { paddingTop: 38, paddingHorizontal: SIDE },
});
