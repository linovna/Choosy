import { useRemoveSong } from "@choosy/shared/changes";
import { t } from "@choosy/shared/i18n";
import { tracksQuery, usePlaylist } from "@choosy/shared/queries";
import { duelsOf } from "@choosy/shared/ranking";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { ask } from "@/design/ask";
import { Bars, Dots, useIsLate } from "@/design/bars";
import { Cover } from "@/design/cover";
import { Deed } from "@/design/deed";
import { Missing } from "@/design/missing";
import { say } from "@/design/message";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { openDeezer } from "@/device/deezer";
import { feel } from "@/device/feel";
import { player, usePreviewStatus } from "@/device/player";
import { isSomeone } from "@/music/artist";
import { goBack } from "@/pages/go-home";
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
  const isLate = useIsLate(status);
  const remove = useRemoveSong(id);
  const row = tracks?.find((t) => t.track.track_id === trackId);
  if (!row || !playlist || !tracks) return <Missing of={tracks ? [mine] : [mine, songs]} none={t("This song is not in the ranking any more")} />;
  const { track } = row;
  const isHeard = status === "playing" || status === "loading";
  return (
    <View style={styles.sheet}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${track.title}, ${track.artist}`}
        accessibilityHint={t(isHeard ? "Stops it" : "Plays it")}
        onPress={() => {
          feel.touch();
          player.toggle(trackId, track.preview_url);
        }}
        style={({ pressed }) => [styles.song, pressed && styles.pressed]}
      >
        <View>
          <Cover url={track.cover_url ?? playlist.picture_med} size={76} corner={5} />
          {(status === "playing" || isLate) && (
            <View style={styles.heard}>
              {isLate ? <Dots /> : <Bars />}
            </View>
          )}
        </View>
        <View style={styles.names}>
          <Words kind="strong" style={styles.title}>
            {track.title}
          </Words>
          <Words quiet>{track.artist}</Words>
          {status === "error" && <Words kind="small">{t("Cannot be heard for now")}</Words>}
        </View>
      </Pressable>
      <Places playlist={playlist} trackId={trackId} />
      <Words style={styles.told}>
        {duelsOf(row, tracks)}
      </Words>
      <View>
        {isSomeone(track.artist) && (
          <Deed
            icon="covers"
            title={t("All the albums of {artist}", { artist: track.artist })}
            onPress={() => {
              goBack(router);
              router.push({ pathname: "/artist", params: { name: track.artist } });
            }}
          />
        )}
        <Deed icon="out" title={t("Listen on Deezer")} onPress={() => openDeezer("track", trackId)} />
        {playlist.role === "owner" && (
          <Deed
            icon="bin"
            title={t("Take it out of the ranking")}
            onPress={() =>
              ask({ title: t("Take {title} out?", { title: track.title }), detail: t(playlist.kind === "playlist" ? "An update from Deezer brings it back, with its duels." : "Its duels are kept, but it is no longer ranked."), yes: t("Take it out") }, () => {
                remove(trackId);
                goBack(router);
                say(t("{title} is out of the ranking", { title: track.title }));
              })
            }
          />
        )}
      </View>
    </View>
  );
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
