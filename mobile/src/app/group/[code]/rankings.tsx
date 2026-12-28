import { t } from "@choosy/shared/i18n";
import { groupQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { Missing } from "@/design/missing";
import { RankingWall } from "@/groups/ranking-wall";
import { Over } from "@/pages/over";

/** Everything that at least two members of a group rank, the most shared first. */
export default function GroupRankings() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const asked = useQuery(groupQuery(code));
  return <Over title={t("Rankings")}>{asked.data ? <RankingWall code={code} rankings={asked.data.rankings} /> : <Missing of={[asked]} />}</Over>;
}
