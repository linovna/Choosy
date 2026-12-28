import { api, type GroupCard, type Playlist } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { groupsProposedQuery, groupsQuery, useGroupMutation } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { Apart } from "@/design/apart";
import { Circle } from "@/design/face";
import { Icon } from "@/design/icon";
import { say } from "@/design/message";
import { Row } from "@/design/row";
import { StepHead } from "@/design/step-head";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { goBack } from "@/pages/go-home";

/** Which of my groups should rank it too: a touch proposes it, and a group that has it opens. */
export function ProposeTo({ playlist, onNew, onBack }: { playlist: Playlist; onNew: () => void; onBack: () => void }) {
  const router = useRouter();
  const { data: groups = [] } = useQuery(groupsQuery);
  const { data: has } = useQuery(groupsProposedQuery(playlist.kind, playlist.deezer_id));
  const propose = useGroupMutation((group: GroupCard) => api.proposeToGroup(group.code, { playlist_id: playlist.playlist_id }));
  const touch = (group: GroupCard) => {
    if (!has || propose.isPending) return;
    if (!has.includes(group.code)) return propose.mutate(group, { onError: ({ message }) => say(message) });
    goBack(router);
    router.push({ pathname: "/group/[code]", params: { code: group.code } });
  };
  return (
    <View style={styles.sheet}>
      <StepHead title={t("Which group should rank it?")} onBack={onBack} />
      <Apart>
        <ScrollView style={styles.list} contentContainerStyle={styles.inside}>
          {groups.map((group) => (
            <Row
              key={group.code}
              before={<Circle people={group.people} size={54} />}
              title={group.name}
              detail={plural(group.nb_people, "member")}
              after={has?.includes(group.code) ? <Words quiet>{t("Proposed")}</Words> : propose.isPending && propose.variables.code === group.code ? <ActivityIndicator color={colors.quiet} /> : undefined}
              onPress={() => touch(group)}
            />
          ))}
          <Row
            before={
              <View style={styles.plus}>
                <Icon name="plus" />
              </View>
            }
            title={t("New group")}
            detail={t("With your friends")}
            onPress={onNew}
          />
        </ScrollView>
      </Apart>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingTop: 30, paddingBottom: 6, gap: 8 },
  // Six and a half: the last one is cut when there are more.
  list: { maxHeight: 455, flexGrow: 0 },
  inside: { paddingBottom: 4 },
  plus: { width: 54, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center", backgroundColor: colors.line },
});
