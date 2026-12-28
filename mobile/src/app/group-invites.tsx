import { t } from "@choosy/shared/i18n";
import { groupInvitesQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { StyleSheet } from "react-native";
import { Missing } from "@/design/missing";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { InvitedRow } from "@/groups/invited";
import { Over } from "@/pages/over";

/** All the groups that friends invite me to, the latest first. */
export default function GroupInvites() {
  const known = useQuery(groupInvitesQuery);
  const all = known.data;
  return (
    <Over title={t("They invite you")}>
      {!all ? <Missing of={[known]} /> : all.length === 0 ? <Words quiet style={styles.none}>{t("All answered")}</Words> : all.map((invited) => <InvitedRow key={invited.group.code} invited={invited} />)}
    </Over>
  );
}

const styles = StyleSheet.create({ none: { paddingHorizontal: SIDE } });
