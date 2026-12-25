import { api } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { keep, tracksQuery, usePlaylist, usePlaylistMutation } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { ask } from "@/design/ask";
import { Bars } from "@/design/bars";
import { Cover } from "@/design/cover";
import { Deed } from "@/design/deed";
import { Missing } from "@/design/missing";
import { say } from "@/design/message";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { player, usePreviewStatus } from "@/device/player";
import { Places } from "@/ranking/places";

/** One song of my ranking: what its duels say, and what can be done with it. */
export default function Song() {
  const params = useLocalSearchParams<"/ranking/[id]/song">();
  const [id, trackId] = [Number(params.id), Number(params.track)];
  const router = useRouter();
  const mine = usePlaylist(id);
  const playlist = mine.data;
  const songs = useQuery(tracksQuery(id));
  const tracks = songs.data;
  const status = usePreviewStatus(trackId);
  const remove = usePlaylistMutation(
    () => api.removeTrack(id, trackId),
    (client, changed) => keep.withoutTrack(client, changed, trackId),
  );
  const at = tracks?.findIndex((t) => t.track.track_id === trackId) ?? -1;
  const row = tracks?.[at];
  if (!row || !playlist || !tracks) return <Missing of={tracks ? [mine] : [mine, songs]} none="This song is not in the ranking any more" />;
  const { track, matches_played, wins, draws, tie_group } = row;
  // Next to it in the ranking, and not told apart yet.
  const rival = tie_group === null ? undefined : [tracks[at - 1], tracks[at + 1]].find((t) => t?.tie_group === tie_group && t.matches_played > 0);
  const isHeard = status === "playing" || status === "loading";
  return (
    <View style={styles.sheet}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${track.title}, ${track.artist}`}
        accessibilityHint={isHeard ? "Stops it" : "Plays it"}
        onPress={() => {
          feel.touch();
          player.toggle(trackId, track.preview_url);
        }}
        style={({ pressed }) => [styles.song, pressed && styles.pressed]}
      >
        <View>
          <Cover url={track.cover_url ?? playlist.picture_med} size={76} corner={5} />
          {isHeard && (
            <View style={styles.heard}>
              <Bars />
            </View>
          )}
        </View>
        <View style={styles.names}>
          <Words kind="strong" style={styles.title}>
            {track.title}
          </Words>
          <Words quiet>{track.artist}</Words>
        </View>
      </Pressable>
      <Places playlist={playlist} trackId={trackId} />
      <Words style={styles.told}>
        {told(matches_played, wins, draws)}
        {rival && ` Too close to ${rival.track.title} to be sure: a few more duels will tell.`}
      </Words>
      <View>
        <Deed icon="out" title="Listen on Deezer" onPress={() => void Linking.openURL(`https://www.deezer.com/track/${trackId}`)} />
        {playlist.role === "owner" && (
          <Deed
            icon="bin"
            title="Take it out of the ranking"
            onPress={() =>
              ask({ title: `Take ${track.title} out?`, detail: playlist.kind === "playlist" ? "An update from Deezer brings it back, with its duels." : "Its duels are kept, but it is no longer ranked.", yes: "Take it out" }, () => {
                remove.mutate(undefined, {
                  onSuccess: () => {
                    router.back();
                    say(`${track.title} is out of the ranking`);
                  },
                  onError: (error) => say(error.message),
                });
              })
            }
          />
        )}
      </View>
    </View>
  );
}

function told(played: number, wins: number, draws: number): string {
  if (played === 0) return "Not in a duel yet.";
  if (played === 1) return wins ? "Won its only duel." : draws ? "Level in its only duel." : "Lost its only duel.";
  const level = draws > 0 ? `, ${draws} level` : "";
  if (wins === played) return `Won its ${played} duels.`;
  if (wins === 0 && draws === 0) return `Lost its ${played} duels.`;
  return `Won ${wins} of its ${plural(played, "duel")}${level}.`;
}

// The system leaves room for its own bar under it.
const styles = StyleSheet.create({
  sheet: { paddingTop: 30, paddingBottom: 6 },
  song: { flexDirection: "row", alignItems: "center", gap: 15, paddingHorizontal: SIDE },
  pressed: { opacity: 0.6 },
  heard: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0, 0, 0, 0.45)", borderRadius: 5 },
  names: { flex: 1, minWidth: 0, gap: 3 },
  title: { fontSize: 20, lineHeight: 25 },
  told: { paddingHorizontal: SIDE, paddingTop: 16, paddingBottom: 12 },
});
