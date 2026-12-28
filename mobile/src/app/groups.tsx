import { t } from "@choosy/shared/i18n";
import { groupsQuery, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Missing } from "@/design/missing";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { GroupRow } from "@/groups/group-row";
import { Over } from "@/pages/over";

/** All the groups I am in, the latest first. */
export default function Groups() {
  const router = useRouter();
  const { data: me } = useMe();
  const known = useQuery(groupsQuery);
  const groups = known.data;
  // A guest only joins.
  const canMake = me?.is_guest === false;
  const make = () => router.push("/group/new");
  return (
    <Over title={t("My groups")} buttons={canMake ? [{ icon: "plus", label: t("New group"), onPress: make }] : []}>
      {!groups ? (
        <Missing of={[known]} />
      ) : groups.length === 0 ? (
        <View style={styles.none}>
          <Words quiet>{t("You are not in a group yet. Friends or not, your duels make one ranking there.")}</Words>
          {canMake && <Button title={t("New group")} onPress={make} />}
        </View>
      ) : (
        groups.map((group) => <GroupRow key={group.code} group={group} />)
      )}
    </Over>
  );
}

const styles = StyleSheet.create({ none: { gap: 22, paddingHorizontal: SIDE } });
