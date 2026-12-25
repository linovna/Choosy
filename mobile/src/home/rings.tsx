import type { Playlist } from "@choosy/shared/api";
import { recordOf } from "@choosy/shared/ranking";
import { useRouter } from "expo-router";
import { memo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Cover } from "@/design/cover";
import { Four } from "@/design/four";
import { Held } from "@/design/held";
import { Icon } from "@/design/icon";
import { Shelf } from "@/design/part";
import { Ring } from "@/design/progress";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { useEntryChoices } from "@/music/entry";
import { stateOf } from "@/records/names";

const RING = 74;
const COVER = 60;

/** What is left to finish, around its cover: a touch goes to its duels. First, a bit of everything. */
export function Rings({ begun, mixed }: { begun: Playlist[]; mixed: Playlist[] }) {
  const router = useRouter();
  return (
    <Shelf>
      {mixed.length > 0 && (
        <Pressable accessibilityRole="button" accessibilityLabel="Your mix: duels from all your music" onPress={() => router.push("/mix")} style={({ pressed }) => [styles.ring, pressed && styles.pressed]}>
          <Ring record={undefined} done={1} size={RING}>
            <Four music={mixed} size={COVER} corner={COVER / 2} isSpread />
            <View style={styles.sign}>
              <Icon name="shuffle" size={17} />
            </View>
          </Ring>
          <Words maxFontSizeMultiplier={1.2} style={[styles.name, styles.strong]}>
            Mix
          </Words>
        </Pressable>
      )}
      {begun.map((playlist) => (
        <Begun key={playlist.playlist_id} playlist={playlist} />
      ))}
    </Shelf>
  );
}

const Begun = memo(function Begun({ playlist }: { playlist: Playlist }) {
  const choices = useEntryChoices(playlist);
  const { record, progress } = recordOf(playlist);
  return (
    <Held href={`/duel/${playlist.playlist_id}`} choices={choices} title={playlist.title} style={styles.ring}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${playlist.title}, ${stateOf(playlist)}`} style={({ pressed }) => pressed && styles.pressed}>
        <Ring record={record} done={Math.max(0.04, progress)} size={RING}>
          <Cover url={playlist.picture_med} size={COVER} corner={COVER / 2} />
        </Ring>
        <Words maxFontSizeMultiplier={1.2} numberOfLines={1} style={styles.name}>
          {playlist.title}
        </Words>
      </Pressable>
    </Held>
  );
});

const styles = StyleSheet.create({
  ring: { width: RING },
  pressed: { transform: [{ scale: 0.94 }] },
  sign: { position: "absolute", width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: colors.page },
  name: { fontSize: 13, lineHeight: 17, paddingTop: 6, textAlign: "center" },
  strong: { fontWeight: "700" },
});
