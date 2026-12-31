import type { Playlist } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { wayToNext } from "@choosy/shared/next-up";
import { recordOf } from "@choosy/shared/ranking";
import { recordTitle } from "@choosy/shared/record-names";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Cover } from "@/design/cover";
import { Icon } from "@/design/icon";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { Badge } from "@/records/badge";
import { Bubble, TIP, useBubble } from "@/ranking/bubble";
import { isSomeone } from "@/music/artist";
import { HowMany } from "@/ranking/how-many";
import { isSketch } from "@/ranking/sketch";
import { stateOf } from "@/records/names";

/** A long word must fit beside the cover, and a long title in three lines. */
export function titleSize(title: string, most: number, room: number) {
  const word = Math.max(...title.split(" ").map((w) => w.length));
  return Math.round(Math.min(most, (room * 1.7) / word, title.length > 26 ? most * 0.72 : most));
}

export const COVER = 128;
/** The ring, and how far it goes out of the corner of the cover, with its dark edge. */
const RING = 46;
const OUT = 12;

/** What is ranked, and the record it has, which its cover shows. */
export function RankingHeader({ playlist, isMine }: { playlist: Playlist; isMine: boolean }) {
  const router = useRouter();
  const { record } = recordOf(playlist);
  const isStarted = playlist.nb_comparisons > 0;
  const { isOpen, toggle, close } = useBubble("ring");
  const cover = <Cover url={playlist.picture_big ?? playlist.picture_med} size={COVER} corner={6} />;
  return (
    <TopOf
      title={playlist.title}
      by={playlist.kind === "album" ? [playlist.artist, playlist.release_date?.slice(0, 4)].filter(Boolean).join(", ") : plural(playlist.nb_tracks, "song")}
      artist={playlist.kind === "album" ? playlist.artist : undefined}
      sleeve={
        <View style={styles.sleeve}>
          {record && isMine ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${recordTitle(record)}, ${stateOf(playlist)}`}
              accessibilityHint={t("Takes it in the hand")}
              onPress={() => router.push({ pathname: "/record/[id]", params: { id: playlist.playlist_id, from: "ranking" } })}
            >
              {cover}
            </Pressable>
          ) : (
            cover
          )}
          {isStarted && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={stateOf(playlist)}
              accessibilityHint={t("Says how far the next record is")}
              onPress={() => {
                feel.touch();
                toggle();
              }}
              style={styles.ring}
            >
              <Badge playlist={playlist} size={RING} inset={3} />
            </Pressable>
          )}
          {isOpen && <Bubble words={wayToNext(playlist)} place={styles.bubble} tip={{ left: COVER + OUT - (RING + 6) / 2 - TIP / 2 }} onClose={close} />}
        </View>
      }
    >
      <HowMany people={playlist.nb_people} kind={playlist.kind} isOnlyAsked={isMine && isSketch(playlist)} />
    </TopOf>
  );
}

/** `artist`: whose name `by` starts with. A touch on it opens all their albums. */
export function TopOf({ title, by, artist, sleeve, children }: { title: string; by: string | null; artist?: string | null; sleeve: ReactNode; children?: ReactNode }) {
  const router = useRouter();
  const size = titleSize(title, 30, 214);
  return (
    <View style={styles.album}>
      {sleeve}
      <View style={styles.words}>
        <Words kind="title" style={{ fontSize: size, lineHeight: size * 1.12, letterSpacing: -size * 0.025 }}>
          {title}
        </Words>
        {artist && isSomeone(artist) ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={by ?? artist}
            accessibilityHint={t("See all their albums")}
            onPress={() => router.push({ pathname: "/artist", params: { name: artist } })}
            style={({ pressed }) => [styles.artist, pressed && styles.pressed]}
          >
            <Words style={styles.shrinks}>{by ?? artist}</Words>
            <Icon name="next" size={17} color={colors.quiet} />
          </Pressable>
        ) : (
          !!by && <Words style={styles.by}>{by}</Words>
        )}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  album: { flexDirection: "row", alignItems: "center", gap: 20, paddingTop: 12, paddingHorizontal: SIDE, paddingBottom: 26, zIndex: 1 },
  /** Its bubble goes over the words beside it. */
  sleeve: { zIndex: 1 },
  ring: { position: "absolute", right: -OUT, bottom: -OUT, width: RING + 6, height: RING + 6 },
  bubble: { top: COVER + OUT + 8, left: 0, width: 300 },
  words: { flex: 1, minWidth: 0, gap: 4 },
  by: { paddingTop: 2 },
  // As high as a finger, without taking more room than the words.
  artist: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 3, minHeight: 44, marginTop: -9, marginBottom: -10 },
  shrinks: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
});
