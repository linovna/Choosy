import { api, type GroupPage, type Playlist } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { found } from "@choosy/shared/music-list";
import { groupQuery, useGroupMutation } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { Apart } from "@/design/apart";
import { Cover } from "@/design/cover";
import { say } from "@/design/message";
import { Round } from "@/design/round";
import { Seek } from "@/design/seek";
import { StepHead } from "@/design/step-head";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useToPropose } from "@/groups/to-propose";
import { goBack } from "@/pages/go-home";

const SIZE = 132;
/** More than that is searched. */
const FEW = 8;

/** Something of my music, for the group to rank it too. */
export default function Propose() {
  const { data: group } = useQuery(groupQuery(useLocalSearchParams<{ code: string }>().code));
  return group ? <Mine group={group} /> : null;
}

function Mine({ group }: { group: GroupPage }) {
  const router = useRouter();
  const mine = useToPropose(group);
  const [typed, setTyped] = useState<string | null>(null);
  const propose = useGroupMutation((playlist: Playlist) => api.proposeToGroup(group.code, playlist.playlist_id));
  const shown = typed ? found(mine, typed) : mine;
  return (
    <View style={styles.sheet}>
      {typed === null ? (
        <StepHead title={t("Propose to {group}", { group: group.name })}>{mine.length > FEW && <Round icon="search" label={t("Search my music")} onPress={() => setTyped("")} />}</StepHead>
      ) : (
        <View style={styles.search}>
          <Seek value={typed} onChange={setTyped} hint={t("Search my music")} label={t("Search my music")} opensKeyboard style={styles.field} />
          <Round icon="cross" label={t("Close the search")} onPress={() => setTyped(null)} />
        </View>
      )}
      <Apart>
        <FlatList
          horizontal
          data={shown}
          keyExtractor={(p) => String(p.playlist_id)}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={styles.list}
          contentContainerStyle={styles.shelf}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.title}
              disabled={propose.isPending}
              onPress={() => propose.mutate(item, { onSuccess: () => goBack(router), onError: (error) => say(error.message) })}
              style={({ pressed }) => [styles.one, (pressed || (propose.isPending && propose.variables === item)) && styles.pressed]}
            >
              <Cover url={item.picture_med} size={SIZE} corner={6} />
              <Words kind="strong" numberOfLines={1} style={styles.title}>
                {item.title}
              </Words>
              {item.artist && (
                <Words kind="small" quiet numberOfLines={1}>
                  {item.artist}
                </Words>
              )}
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
  pressed: { opacity: 0.6 },
});
