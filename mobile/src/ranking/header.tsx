import type { Playlist } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { recordOf } from "@choosy/shared/ranking";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Cover } from "@/design/cover";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { Badge } from "@/records/badge";
import { DeezerPill } from "@/ranking/deezer-pill";
import { nameOf, stateOf } from "@/records/names";

/** A long word must fit beside the cover, and a long title in three lines. */
export function titleSize(title: string, most: number, room: number) {
  const word = Math.max(...title.split(" ").map((w) => w.length));
  return Math.round(Math.min(most, (room * 1.7) / word, title.length > 26 ? most * 0.72 : most));
}

export const COVER = 128;

/** What is ranked, and the record it has. */
export function RankingHeader({ playlist, isMine }: { playlist: Playlist; isMine: boolean }) {
  const router = useRouter();
  const { record, next } = recordOf(playlist);
  const isStarted = playlist.nb_comparisons > 0;
  const sleeve = (
    <>
      <Cover url={playlist.picture_big ?? playlist.picture_med} size={COVER} corner={6} />
      {isStarted && <Badge playlist={playlist} size={46} inset={-9} />}
    </>
  );
  return (
    <TopOf
      title={playlist.title}
      by={playlist.kind === "album" ? playlist.artist : plural(playlist.nb_tracks, "song")}
      sleeve={
        record && isMine ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${nameOf(record)} record, ${stateOf(playlist)}`}
          accessibilityHint="Takes it in the hand"
          onPress={() => router.push({ pathname: "/record/[id]", params: { id: playlist.playlist_id, from: "ranking" } })}
        >
          {sleeve}
        </Pressable>
        ) : (
        <View accessible={isStarted} accessibilityLabel={isStarted ? stateOf(playlist) : undefined}>
          {sleeve}
        </View>
        )
      }
    >
        {record && <Words kind="strong">{isMine ? `My ${record} record` : `${nameOf(record)} record`}</Words>}
        {!next && <Words quiet>The highest one</Words>}
        {!isStarted && playlist.kind === "album" && <Words quiet>{plural(playlist.nb_tracks, "song")}</Words>}
        <DeezerPill kind={playlist.kind} id={playlist.deezer_id} />
    </TopOf>
  );
}

/** A cover, and beside it a name as large as there is room for. */
export function TopOf({ title, by, sleeve, children }: { title: string; by: string | null; sleeve: ReactNode; children?: ReactNode }) {
  const size = titleSize(title, 30, 214);
  return (
    <View style={styles.album}>
      {sleeve}
      <View style={styles.words}>
        <Words kind="title" style={{ fontSize: size, lineHeight: size * 1.12, letterSpacing: -size * 0.025 }}>
          {title}
        </Words>
        {!!by && <Words style={styles.by}>{by}</Words>}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  album: { flexDirection: "row", alignItems: "center", gap: 20, paddingTop: 12, paddingHorizontal: SIDE, paddingBottom: 26, zIndex: 1 },
  words: { flex: 1, minWidth: 0, gap: 4 },
  by: { paddingTop: 2 },
});
