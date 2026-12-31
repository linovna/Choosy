import { plural, tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { MIX_DUELS } from "@choosy/shared/mix";
import { nameOf } from "@choosy/shared/record-names";
import { duelsForRecords, RULES } from "@choosy/shared/rules";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Part } from "@/design/part";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { SITE } from "@/device/site";
import { Over } from "@/pages/over";
import { Record } from "@/records/record";

/** For the example: an album of an ordinary length. */
const SONGS = 12;

/**
 * Where the ratings, the duels and the records come from, in a few words. The site has the details and the formulas. The rules are in
 * docs/ranking-rules.md and docs/social-rules.md: a change there changes this page too.
 */
export default function HowItWorks() {
  const router = useRouter();
  return (
    <Over title={t("How it works")}>
      <Said title={t("Your answers")}>
        <Words>{t("You never give a song a mark. You only say which of two you prefer.")}</Words>
        <View style={styles.card}>
          <Answer name={t("A swipe")}>{t("This song goes above the other.")}</Answer>
          <Answer name={t("A longer swipe")}>{t("It goes far above.")}</Answer>
          <Answer name={t("Equal")}>{t("They are worth about the same.")}</Answer>
          <Answer name={t("Skip")}>{t("You don’t know one of them. Nothing changes, and both stay away for {duels} duels.", { duels: RULES.SKIP_REST })}</Answer>
        </View>
        <Button title={t("Practise in a few duels")} kind="calm" onPress={() => router.push({ pathname: "/practice", params: { again: "yes" } })} />
      </Said>
      <Said title={t("Ratings")}>
        <Words>{t("Every song starts at {start}. The app looks for the ratings that best explain all your answers at once: your last duel counts as much as your first.", { start: RULES.START_RATING })}</Words>
        <Words>{t("The gap between two ratings says how likely you are to prefer one to the other.")}</Words>
      </Said>
      <Said title={t("Choice of the duels")}>
        <Words>{t("Each duel is chosen to teach as much as possible: the song that has played least, against the one with the closest rating. One in {often} is a surprise.", { often: 1 / RULES.SURPRISE_CHANCE })}</Words>
        <Words>{t("Hearing the same songs over and over is tiring, so a pause comes once each has played {duels} duels, or after {long} duels of a long playlist. You can always keep going.", { duels: RULES.DUELS_PER_DOSE, long: RULES.DUELS_BEFORE_PAUSE })}</Words>
        <Words>{t("Your very first set of duels is shorter: {duels} duels, to see what it gives.", { duels: RULES.FIRST_SET_DUELS })}</Words>
      </Said>
      <Said title={t("Records")}>
        <Words>{t("A ranking wins a record once every one of its songs has played enough. A duel counts for both of its songs, so for an album of {songs} songs:", { songs: SONGS })}</Words>
        <View style={styles.card}>
          {duelsForRecords(SONGS).map(({ name, rounds, duels }) => (
            <View key={name} accessible accessibilityLabel={t("{record}: {rounds} duels for each song, {duels} in all for {songs} songs", { record: nameOf(name), rounds, duels, songs: SONGS })} style={styles.record}>
              <Record record={name} skin="classic" size={44} />
              <View style={styles.grows}>
                <Words kind="strong">{nameOf(name)}</Words>
                <Words kind="small" quiet>
                  {tn(rounds, "{n} duel for each song", "{n} duels for each song")}
                </Words>
              </View>
              <View style={styles.many}>
                <Words kind="heading">{plural(duels, "duel")}</Words>
                <Words kind="small" quiet>
                  {t("in all")}
                </Words>
              </View>
            </View>
          ))}
        </View>
      </Said>
      <Said title={t("Every day")}>
        <Words>{t("A few duels a day, in any of your rankings, make a streak. A day ends at midnight, wherever you are, and one day off a week does not end it.")}</Words>
      </Said>
      <Said title={t("Everyone")}>
        <Words>{t("The popularity of a song is how often someone taken at random prefers it to another song of the album, out of ten. 5 is as often as not, and a 10 is rare.")}</Words>
      </Said>
      <Said title={t("With friends")}>
        <Words>{t("When friends and you have played enough on the same album or playlist, “Friends” puts all your duels together, and says who counts. Each has one voice: playing ten times more does not weigh ten times more.")}</Words>
        <Words>{t("A ranking that is hidden, or of someone whose page nobody sees, never counts for the others.")}</Words>
        <Words>{t("A group works the same way with whoever is in it, friends or not. Joining is agreeing to count there, even if nobody sees your page.")}</Words>
        <Words>{t("How much you are the same is the chance that you would both pick the same of two songs. At 50%, your tastes have nothing to do with each other.")}</Words>
        <Words>{t("Your friends see what you ranked lately and which songs you prefer, unless you hid it or nobody sees your page.")}</Words>
      </Said>
      <Said title={t("The mix")}>
        <Words>{t("{duels} duels from everything you rank, each between two songs of the same album or playlist. Each answer counts there, as if you had opened it.", { duels: MIX_DUELS })}</Words>
      </Said>
      <Said title={t("The final")}>
        <Words>{t("A rating only means something inside its own album. So the songs that stand out most in your rankings meet in a final, and the first {favourites} are your favourites.", { favourites: RULES.FAVOURITES })}</Words>
      </Said>
      <View style={styles.more}>
        <Button title={t("The details, on the site")} kind="calm" onPress={() => void Linking.openURL(`${SITE}/how-it-works`)} />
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
