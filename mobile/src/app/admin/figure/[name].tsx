import { FIGURES } from "@choosy/shared/admin";
import type { AdminFigureName } from "@choosy/shared/api";
import { adminEvolutionQuery } from "@choosy/shared/queries";
import { useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Answer } from "@/admin/answer";
import { Days } from "@/admin/days";
import { AdminPage, Period, usePeriod } from "@/admin/page";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** One figure, day by day. */
export default function Figure() {
  const { name } = useLocalSearchParams<{ name: AdminFigureName }>();
  const days = usePeriod();
  const { name: title, unit } = FIGURES[name] ?? FIGURES.active;
  return (
    <AdminPage title={title}>
      <Period />
      <Answer query={adminEvolutionQuery(name, days)}>{(data) => <Days key={days} days={data} isShare={name === "came_back"} />}</Answer>
      <View style={styles.unit}>
        <Words kind="small" quiet>
          {unit}. Days end at midnight in universal time.
        </Words>
      </View>
    </AdminPage>
  );
}

const styles = StyleSheet.create({ unit: { paddingTop: 22, paddingHorizontal: SIDE } });
