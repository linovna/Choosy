import { coverUrl } from "@choosy/shared/cover-size";
import { CATEGORIES, FIRST_ALBUMS, MAX_PICKS } from "@choosy/shared/first-albums";
import { t } from "@choosy/shared/i18n";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/design/button";
import { Chips } from "@/design/chips";
import { GlassButtons } from "@/design/glass";
import { say } from "@/design/message";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { beSomeone } from "@/music/bring";
import { PickWall, type Pickable } from "@/music/pick-wall";
import { goHome } from "@/pages/go-home";

const ALL: Pickable[] = FIRST_ALBUMS.map((album) => ({ kind: "album", id: album.id, title: album.title, author: album.artist, cover: coverUrl(album, 500) }));

/** For whoever has nothing to rank yet: the albums one knows by heart, to touch, which then wait on Home. */
export default function ByHeart() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  /** The albums of the songs just chosen, which come first. */
  const { liked = "" } = useLocalSearchParams<{ liked?: string }>();
  const [category, setCategory] = useState(CATEGORIES[0]!);
  const items = useMemo(() => {
    const first = liked.split(",").map(Number);
    const shown = ALL.filter((_, i) => category.has(FIRST_ALBUMS[i]!));
    return [...first.flatMap((id) => shown.find((album) => album.id === id) ?? []), ...shown.filter(({ id }) => !first.includes(id))];
  }, [liked, category]);
  const leave = useMutation<void, Error, "search" | "deezer">({
    mutationFn: () => beSomeone(),
    onSuccess: (_, to) => {
      goHome(router, "Search"); // not shown
      if (to === "deezer") router.push("/deezer");
    },
    onError: ({ message }) => say(message),
  });
  return (
    <View style={styles.all}>
      <PickWall
        items={items}
        most={MAX_PICKS}
        header={
          <View style={[styles.head, { paddingTop: top + 30 }]}>
            <View style={styles.top}>
              <Words kind="title" style={styles.title}>
                {t("Which albums do you know by heart?")}
              </Words>
              <GlassButtons buttons={[{ icon: "search", label: t("Search for another album"), onPress: () => leave.mutate("search") }]} />
            </View>
            <Chips among={CATEGORIES.map(({ name }) => t(name))} value={t(category.name)} onChange={(chosen) => setCategory(CATEGORIES.find(({ name }) => t(name) === chosen)!)} />
          </View>
        }
        footer={
          <View style={styles.others}>
            <Words kind="heading">{t("Not here?")}</Words>
            <Button title={t("Search for an album")} kind="calm" isBusy={leave.isPending && leave.variables === "search"} onPress={() => leave.mutate("search")} />
            <Button title={t("Bring my music from Deezer")} kind="calm" isBusy={leave.isPending && leave.variables === "deezer"} onPress={() => leave.mutate("deezer")} />
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: colors.page },
  head: { gap: 20, paddingBottom: 18 },
  top: { flexDirection: "row", gap: 12, paddingLeft: SIDE, paddingRight: 12 },
  title: { flex: 1, fontSize: 34, lineHeight: 38 },
  others: { gap: 12, paddingTop: 34, paddingHorizontal: SIDE },
});
