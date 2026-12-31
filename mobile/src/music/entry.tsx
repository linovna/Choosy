import type { Playlist } from "@choosy/shared/api";
import { useRankingChange } from "@choosy/shared/changes";
import { nth, plural } from "@choosy/shared/format";
import type { SongFound } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { authorOf } from "@choosy/shared/kinds";
import { useMe } from "@choosy/shared/queries";
import { recordOf } from "@choosy/shared/ranking";
import { recordTitle } from "@choosy/shared/record-names";
import { dressOf } from "@choosy/shared/trophies/skins";
import { useRouter } from "expo-router";
import { memo, useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Cover } from "@/design/cover";
import { Fade } from "@/design/fade";
import { Held } from "@/design/held";
import { Icon } from "@/design/icon";
import { Menu, type Choice } from "@/design/menu";
import { Bar } from "@/design/progress";
import { Row } from "@/design/row";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { stateOf } from "@/records/names";
import { Record } from "@/records/record";
import { archiveOrNot, listenOnDeezer } from "@/ranking/choices";

/** What can be done with a ranking from a list: behind its three dots, and held under the finger. */
export function useEntryChoices(playlist: Playlist): Choice[] {
  const router = useRouter();
  const change = useRankingChange(playlist.playlist_id);
  return useMemo(() => {
    const params = { id: playlist.playlist_id };
    return [
      { title: playlist.nb_comparisons > 0 ? t("Keep ranking") : t("Rank it"), symbol: "rectangle.split.2x1", onPress: () => router.push({ pathname: "/duel/[id]", params }) },
      { title: t("See the ranking"), symbol: "list.number", onPress: () => router.push({ pathname: "/ranking/[id]", params }) },
      listenOnDeezer(playlist),
      ...(playlist.role === "viewer" ? [] : [archiveOrNot(playlist, change)]),
    ];
  }, [router, playlist, change]);
}

function saidOf(p: Playlist) {
  if (p.kind === "album") return p.artist ?? "";
  const [author, songs] = [authorOf(p), plural(p.nb_tracks, "song")];
  return author ? t("Playlist by {author}, {songs}", { author, songs }) : t("Playlist, {songs}", { songs });
}

/** A ranking in a list. `song`: what the search found in it. */
export const Entry = memo(function Entry({ playlist, song }: { playlist: Playlist; song?: SongFound }) {
  const choices = useEntryChoices(playlist);
  const { data: me } = useMe();
  const { record, progress } = recordOf(playlist);
  return (
    <Held href={`/ranking/${playlist.playlist_id}`} choices={choices}>
      <Row
        before={<Cover url={playlist.picture_med} size={50} corner={4} />}
        title={playlist.title}
        detail={song ? (song.place ? `${song.title}, ${nth(song.place)}` : t("With {song}", { song: song.title })) : saidOf(playlist)}
        under={!song && playlist.nb_comparisons > 0 && <Bar record={record} done={Math.max(0.03, progress)} width={128} />}
        after={record && <Record record={record} skin={dressOf(playlist, me?.record_skin)} ranking={playlist.playlist_id} size={29} />}
        state={stateOf(playlist)}
        aside={
          <Menu label={t("More on {title}", { title: playlist.title })} choices={choices}>
            <View style={styles.dots}>
              <Icon name="more" size={22} color={colors.quiet} />
            </View>
          </Menu>
        }
      />
    </Held>
  );
});

/** The same, as a cover among others. */
export const CoverEntry = memo(function CoverEntry({ playlist, size }: { playlist: Playlist; size: number }) {
  const choices = useEntryChoices(playlist);
  const { record, progress } = recordOf(playlist);
  const isStarted = playlist.nb_comparisons > 0;
  return (
    <Held href={`/ranking/${playlist.playlist_id}`} choices={choices} style={{ width: size }}>
      <Pressable accessibilityRole="button" accessibilityLabel={[playlist.title, stateOf(playlist), record && recordTitle(record)].filter(Boolean).join(", ")} style={({ pressed }) => pressed && styles.pressed}>
        <View style={styles.cover}>
          <Cover url={playlist.picture_big ?? playlist.picture_med} size={size} corner={6} />
          {isStarted && (
            <>
              <Fade from={1} to={0.6} color="#0a080e" style={styles.shade} />
              <View style={styles.bar}>
                <Bar record={record} done={Math.max(0.05, progress)} />
              </View>
            </>
          )}
        </View>
        <Words kind="small" numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.title}>
          {playlist.title}
        </Words>
      </Pressable>
    </Held>
  );
});

const styles = StyleSheet.create({
  // As large as a finger, close to the edge.
  dots: { width: 44, height: 50, marginRight: -18, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.6 },
  cover: { borderRadius: 6, overflow: "hidden" },
  shade: { opacity: 0.75 },
  bar: { position: "absolute", left: 9, right: 9, bottom: 9 },
  title: { fontSize: 13.5, fontWeight: "600", paddingTop: 6 },
});
