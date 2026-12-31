import { api } from "@choosy/shared/api";
import { thumbnail } from "@choosy/shared/cover-size";
import { useDebounced } from "@choosy/shared/use-debounced";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { change, NAMES, useChange, type Kind } from "@/admin/featured";
import { AdminPage } from "@/admin/page";
import { Cover } from "@/design/cover";
import { Missing } from "@/design/missing";
import { Row } from "@/design/row";
import { Seek } from "@/design/seek";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useGoBack } from "@/pages/go-home";

/** Another album for a week, or another song for a day, among those of Deezer. */
export default function Replace() {
  const goBack = useGoBack();
  const { kind: asked, day, when, shown } = useLocalSearchParams<{ kind: Kind; day: string; when: string; shown?: string }>();
  const kind = asked === "track" ? "track" : "album";
  const [typed, type] = useState("");
  const text = useDebounced(typed.trim(), 350);
  const search = useQuery({ queryKey: ["admin", "featured", kind, "search", text], queryFn: () => api.searchFeatured(kind, text), enabled: text !== "", placeholderData: keepPreviousData });
  const plan = useChange(kind, (id: number) => api.planFeatured(kind, day, id), "Planned");
  const { title, what } = NAMES[kind];
  return (
    <AdminPage title={when} isCard>
      <View style={styles.search}>
        <Words quiet>{title}</Words>
        <Seek value={typed} onChange={type} hint={`Search ${what}`} label={`Search ${what} on Deezer`} opensKeyboard />
      </View>
      {text !== "" && !search.data && <Missing of={[search]} />}
      {text !== "" && search.data?.length === 0 && !search.isFetching && (
        <Words quiet style={styles.none}>
          Nothing found.
        </Words>
      )}
      {text !== "" &&
        search.data?.map(({ deezer_id, title: name, artist, album, cover_url }) => (
          <Row
            key={deezer_id}
            isTight
            before={<Cover url={thumbnail(cover_url)} size={46} corner={5} />}
            title={name}
            // The album of a song tells its versions apart.
            detail={kind === "track" ? `${artist} · ${album}` : artist}
            onPress={() => !plan.isPending && change(() => plan.mutate(deezer_id, { onSuccess: goBack }), shown)}
          />
        ))}
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  search: { gap: 14, paddingHorizontal: SIDE, paddingBottom: 14 },
  none: { paddingHorizontal: SIDE },
});
