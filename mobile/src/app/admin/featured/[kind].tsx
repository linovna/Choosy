import { api } from "@choosy/shared/api";
import { thumbnail } from "@choosy/shared/cover-size";
import { adminFeaturedQuery } from "@choosy/shared/queries";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Answer } from "@/admin/answer";
import { change, NAMES, useChange, whenOf, type Kind } from "@/admin/featured";
import { AdminPage } from "@/admin/page";
import { Cover } from "@/design/cover";
import { Icon } from "@/design/icon";
import { Menu } from "@/design/menu";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** What Home shows to everyone, now and next: chosen by itself, unless one of us plans it. */
export default function Featured() {
  const router = useRouter();
  const kind: Kind = useLocalSearchParams<{ kind: Kind }>().kind === "track" ? "track" : "album";
  const { title, about } = NAMES[kind];
  const leave = useChange(kind, (day: string) => api.leaveFeatured(kind, day), "Chosen by itself again");
  const draw = useChange(kind, (day: string) => api.drawFeatured(kind, day), "Another one is chosen");
  const changing = leave.isPending ? leave.variables : draw.isPending ? draw.variables : undefined;
  return (
    <AdminPage title={title}>
      <Words quiet style={styles.about}>
        {about}
      </Words>
      <Answer query={adminFeaturedQuery(kind)}>
        {(coming) =>
          coming.map((music, i) => {
            const isNow = i === 0;
            const when = whenOf(kind, music.day, isNow);
            const shown = isNow ? music.title : undefined;
            return (
              <Menu
                key={music.day}
                label={`${when}: ${music.title}, ${music.artist}${music.is_planned ? ", planned" : ""}`}
                choices={[
                  { title: "Replace", symbol: "magnifyingglass", isOff: changing !== undefined, onPress: () => router.push({ pathname: "/admin/replace", params: { kind, day: music.day, when, shown } }) },
                  music.is_planned
                    ? { title: "Let Choosy choose", symbol: "arrow.uturn.backward", isOff: changing !== undefined, onPress: () => change(() => leave.mutate(music.day), shown) }
                    : { title: "Reroll", symbol: "dice", isOff: changing !== undefined, onPress: () => change(() => draw.mutate(music.day), shown) },
                ]}
              >
                <View style={styles.line}>
                  <Cover url={thumbnail(music.cover_url)} size={isNow ? 76 : 54} corner={6} />
                  <View style={styles.words}>
                    <Words kind="small" quiet={!isNow && !music.is_planned} style={music.is_planned && styles.planned}>
                      {[when, music.is_planned && "Planned"].filter(Boolean).join(" · ")}
                    </Words>
                    <Words kind="strong" numberOfLines={1}>
                      {music.title}
                    </Words>
                    <Words kind="small" quiet numberOfLines={1}>
                      {music.artist}
                    </Words>
                  </View>
                  {changing === music.day ? <ActivityIndicator color={colors.quiet} /> : <Icon name="more" size={22} color={colors.quiet} />}
                </View>
              </Menu>
            );
          })
        }
      </Answer>
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  about: { paddingHorizontal: SIDE, paddingBottom: 14 },
  line: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 64, paddingVertical: 8, paddingHorizontal: SIDE },
  words: { flex: 1, minWidth: 0 },
  planned: { color: colors.lilac },
});
