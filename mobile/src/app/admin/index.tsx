import { plural } from "@choosy/shared/format";
import { adminFeedbackQuery, adminOverviewQuery, adminReportsQuery, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Answer } from "@/admin/answer";
import { FigureLine } from "@/admin/figures";
import { AdminPage, Period, usePeriod } from "@/admin/page";
import { Group, Line } from "@/design/group";

/** What waits for a decision, then how Choosy is doing, then the way to the rest. */
export default function Admin() {
  const router = useRouter();
  const days = usePeriod();
  const { data: me } = useMe();
  const { data: people } = useQuery({ ...adminReportsQuery, enabled: me?.is_admin === true });
  const { data: written } = useQuery({ ...adminFeedbackQuery, enabled: me?.is_admin === true });
  const count = (n: number | undefined) => (n === undefined ? "" : n === 0 ? "None" : String(n));
  return (
    <AdminPage title="Admin">
      <Group hasIcons title="To read">
        <Line icon="people" title="Reported people" value={count(people?.filter((p) => p.is_active).length)} isWhole onPress={() => router.push("/admin/reports")} />
        <Line icon="talk" title="Messages" value={count(written?.length)} isWhole onPress={() => router.push("/admin/feedback")} />
      </Group>
      <Period />
      <Answer query={adminOverviewQuery(days)}>
        {(data) => (
          <Group note={`${plural(data.nb_accounts, "account")} in all.`}>
            <FigureLine name="active" figure={data.active} />
            <FigureLine name="accounts" figure={data.accounts} />
            <FigureLine name="duels" figure={data.duels} />
            <FigureLine name="came_back" figure={data.came_back} isShare />
          </Group>
        )}
      </Answer>
      <Group hasIcons title="More figures">
        <Line icon="chart" title="Growth" onPress={() => router.push("/admin/growth")} />
        <Line icon="music" title="Music" onPress={() => router.push("/admin/music")} />
        <Line icon="world" title="Visits" onPress={() => router.push("/admin/visits")} />
        <Line icon="gear" title="System" onPress={() => router.push("/admin/system")} />
      </Group>
      <Group hasIcons title="On Home, for everyone">
        <Line icon="covers" title="Album of the week" onPress={() => router.push({ pathname: "/admin/featured/[kind]", params: { kind: "album" } })} />
        <Line icon="play" title="Song of the day" onPress={() => router.push({ pathname: "/admin/featured/[kind]", params: { kind: "track" } })} />
      </Group>
    </AdminPage>
  );
}
