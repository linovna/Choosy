import type { MixAnswer } from "@choosy/shared/mix";
import { recapOf } from "@choosy/shared/mix";
import { plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { useMe } from "@choosy/shared/queries";
import { duelsLeft, recordOf } from "@choosy/shared/ranking";
import { goalOf } from "@choosy/shared/record-names";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Bar } from "@/design/progress";
import { Row } from "@/design/row";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { Stage } from "@/duel/stage";
import { IdeaInvitation } from "@/feedback/idea-invitation";
import { Eyes } from "@/mascot/eyes";
import { goBack } from "@/pages/go-home";
import { NewSkins } from "@/records/new-skins";

const SHOWN = 4;

/** The end of a mix: what it moved, and another one. */
export function MixOver({ answers, onAnother }: { answers: MixAnswer[]; onAnother: () => void }) {
  const router = useRouter();
  const { data: me } = useMe();
  const { rankings } = recapOf(answers);
  return (
    <Stage
      actions={
        <>
          <Button title={t("Another mix")} isDuel onPress={onAnother} />
          <Button title={t("Done")} kind="plain" onPress={() => goBack(router)} />
        </>
      }
    >
      <Eyes height={68} skin={me?.eyes_skin} style={styles.eyes} />
      <Words kind="title" style={styles.words}>
        {t("That was your mix")}
      </Words>
      <Words quiet style={styles.words}>
        {t("{duels}, from {rankings}", { duels: plural(answers.length, "duel"), rankings: plural(rankings.length, "ranking") })}
      </Words>
      <NewSkins />
      <View style={styles.rankings}>
        {rankings.slice(0, SHOWN).map(({ after, duels }) => {
          const { record, next, progress } = recordOf(after);
          return (
            <Row
              key={after.playlist_id}
              before={<Cover url={after.picture_med} size={50} corner={4} />}
              title={after.title}
              detail={next ? t("{duels}, {left} left to {record}", { duels: plural(duels, "duel"), left: duelsLeft(after), record: goalOf(next.name) }) : plural(duels, "duel")}
              under={<Bar record={record} done={progress} width={128} />}
              onPress={() => router.replace({ pathname: "/ranking/[id]", params: { id: after.playlist_id } })}
            />
          );
        })}
      </View>
      <IdeaInvitation />
    </Stage>
  );
}

const styles = StyleSheet.create({
  eyes: { marginBottom: 14 },
  words: { textAlign: "center" },
  // Lines go to the sides of the screen.
  rankings: { alignSelf: "stretch", marginHorizontal: -SIDE, paddingTop: 18 },
});
