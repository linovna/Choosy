import type { ComparedTrack } from "@choosy/shared/api";
import { nth } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { Pressable, StyleSheet, View } from "react-native";
import { Sounding } from "@/design/bars";
import { Cover } from "@/design/cover";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { player, usePreviewStatus } from "@/device/player";

/** A song that two people ranked, with the place each gives it. A touch plays it. */
export function ComparedSong({ song: { track, my_place, their_place }, name }: { song: Pick<ComparedTrack, "track" | "my_place" | "their_place">; name: string }) {
  const status = usePreviewStatus(track.track_id);
  const isHeard = status === "playing" || status === "loading";
  const places = t("{mine} for you, {theirs} for {name}", { mine: nth(my_place), theirs: nth(their_place), name });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${track.title}, ${places}`}
      accessibilityHint={t(isHeard ? "Stops it" : "Plays it")}
      onPress={() => {
        feel.touch();
        player.toggle(track.track_id, track.preview_url);
      }}
      style={({ pressed }) => [styles.song, pressed && styles.pressed]}
    >
      <Cover url={track.cover_url} size={52} corner={5} />
      <View style={styles.words}>
        <Words kind="strong" numberOfLines={1}>
          {track.title}
        </Words>
        <Words kind="small" quiet numberOfLines={1}>
          {status === "error" ? t("Cannot be heard for now") : places}
        </Words>
      </View>
      <Sounding status={status} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  song: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 64 },
  pressed: { opacity: 0.6 },
  words: { flex: 1, minWidth: 0 },
});
