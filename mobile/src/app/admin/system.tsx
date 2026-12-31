import { compact, exact, formatDaysAgo, percent } from "@choosy/shared/format";
import { adminSystemQuery } from "@choosy/shared/queries";
import { StyleSheet, View } from "react-native";
import { Answer } from "@/admin/answer";
import { FigureLine } from "@/admin/figures";
import { AdminPage } from "@/admin/page";
import { Shares } from "@/admin/shares";
import { Group, Line } from "@/design/group";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";

const megabytes = (size: number) => (size < 10 ? `${size.toFixed(1)} MB` : `${exact(Math.round(size))} MB`);

export default function System() {
  return (
    <AdminPage title="System">
      <Answer query={adminSystemQuery}>
        {(data) => (
          <>
            <Group>
              <FigureLine name="all_duels" figure={data.nb_duels} />
              <Line title="Guests now" value={compact(data.nb_guests)} isWhole />
              <Line title="People on the taste map" detail={data.tastes_learned_at ? `Drawn ${formatDaysAgo(data.tastes_learned_at)}` : "Not drawn yet"} value={compact(data.tastes_people)} isWhole />
            </Group>
            {data.database_mb !== null && (
              <Shares
                title="Database"
                note={`of ${megabytes(data.database_limit_mb)}`}
                of={data.database_limit_mb}
                shares={[
                  { name: "In all", value: data.database_mb, text: megabytes(data.database_mb), detail: percent(data.database_mb / data.database_limit_mb) },
                  ...data.tables.map(({ name, megabytes: size }) => ({ name, value: size, text: megabytes(size), isInside: true })),
                ]}
              />
            )}
            <View style={styles.version}>
              <Words kind="small" quiet>
                {[`Version ${data.version}`, data.commit].filter(Boolean).join(", ")}
              </Words>
            </View>
          </>
        )}
      </Answer>
    </AdminPage>
  );
}

const styles = StyleSheet.create({ version: { paddingTop: 24, paddingHorizontal: SIDE } });
