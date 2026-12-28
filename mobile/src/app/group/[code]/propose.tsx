import { api, type GroupPage } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { groupQuery, useGroupMutation } from "@choosy/shared/queries";
import { useToPropose, type ToPropose } from "@choosy/shared/to-propose";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from "react-native";
import { Apart } from "@/design/apart";
import { Cover } from "@/design/cover";
import { Icon } from "@/design/icon";
import { say } from "@/design/message";
import { Round } from "@/design/round";
import { Seek } from "@/design/seek";
import { StepHead } from "@/design/step-head";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { goBack } from "@/pages/go-home";

const SIZE = 132;

/** An album for the group to rank together: from my music, or any other once it is searched. */
export default function Propose() {
  const { data: group } = useQuery(groupQuery(useLocalSearchParams<{ code: string }>().code));
  return group ? <Albums group={group} /> : null;
}

function Albums({ group }: { group: GroupPage }) {
  const router = useRouter();
  const [typed, setTyped] = useState<string | null>(null);
  const { found, isComing, error } = useToPropose(group, typed ?? "");
  const propose = useGroupMutation(({ music }: ToPropose) => api.proposeToGroup(group.code, music));
  return (
    <View style={styles.sheet}>
      {typed === null ? (
        <StepHead title={t("Propose to {group}", { group: group.name })}>
          <Round icon="search" label={t("Search an album")} onPress={() => setTyped("")} />
        </StepHead>
      ) : (
        <View style={styles.search}>
          <Seek value={typed} onChange={setTyped} hint={t("Search an album")} label={t("Search an album")} opensKeyboard style={styles.field} />
          <Round icon="cross" label={t("Close the search")} onPress={() => setTyped(null)} />
        </View>
      )}
      <Apart>
        <FlatList
          horizontal
          data={found}
          keyExtractor={({ key }) => key}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={styles.list}
          contentContainerStyle={styles.shelf}
          ListFooterComponent={
            typed === null ? (
              <Pressable accessibilityRole="button" onPress={() => setTyped("")} style={({ pressed }) => [styles.one, pressed && styles.pale]}>
                <View style={styles.other}>
                  <Icon name="search" size={30} />
                </View>
                <Words kind="strong" numberOfLines={1} style={styles.title}>
                  {t("Another album")}
                </Words>
              </Pressable>
            ) : isComing ? (
              <ActivityIndicator color={colors.quiet} style={styles.coming} />
            ) : undefined
          }
          ListEmptyComponent={
            isComing || typed === null ? undefined : (
              <View style={styles.none}>
                <Words quiet>{error?.message ?? (typed?.trim() ? t("Nothing by that name") : t("The group has all your music. Search any other album."))}</Words>
              </View>
            )
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.isThere ? `${item.title}, ${t("Already in the group")}` : item.title}
              disabled={propose.isPending || item.isThere}
              onPress={() => propose.mutate(item, { onSuccess: () => goBack(router), onError: (failure) => say(failure.message) })}
              style={({ pressed }) => [styles.one, (pressed || item.isThere || (propose.isPending && propose.variables.key === item.key)) && styles.pale]}
            >
              <Cover url={item.picture_med} size={SIZE} corner={6} />
              <Words kind="strong" numberOfLines={1} style={styles.title}>
                {item.title}
              </Words>
              <Words kind="small" quiet numberOfLines={1}>
                {item.isThere ? t("Already in the group") : item.artist}
              </Words>
            </Pressable>
          )}
        />
      </Apart>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingTop: 30, paddingBottom: 14, gap: 16 },
  search: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, paddingHorizontal: SIDE },
  field: { flex: 1, height: 44, borderRadius: 22 },
  // Its own height: a search that finds nothing does not move the sheet.
  list: { height: SIZE + 60, flexGrow: 0 },
  shelf: { gap: 12, paddingHorizontal: SIDE },
  one: { width: SIZE },
  title: { paddingTop: 8 },
  pale: { opacity: 0.5 },
  other: { width: SIZE, height: SIZE, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised },
  coming: { width: SIZE, height: SIZE },
  none: { height: SIZE, justifyContent: "center" },
});
