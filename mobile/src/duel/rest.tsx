import type { Playlist } from "@choosy/shared/api";
import { doses } from "@choosy/shared/doses";
import { plural } from "@choosy/shared/format";
import { playlistsQuery, tracksQuery, useMe } from "@choosy/shared/queries";
import { PODIUM_FROM } from "@choosy/shared/ranking";
import { drawSuggestions } from "@choosy/shared/suggestions";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { Stage } from "@/duel/stage";
import { Eyes, type EyesHandle } from "@/mascot/eyes";

const GAP = 14;

/** Enough of this ranking for now: something else is suggested, and one can still go on. */
export function Rest({ playlist, onKeepGoing }: { playlist: Playlist; onKeepGoing: () => void }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { data: me } = useMe();
  const { data: rows } = useQuery(tracksQuery(playlist.playlist_id));
  const { data: playlists } = useQuery(playlistsQuery);
  const eyes = useRef<EyesHandle>(null);
  const { playlist_id: id } = playlist;
  useEffect(() => {
    doses.done(id);
    eyes.current?.play("suggest");
  }, [id]);
  // Drawn once: they must not change under the finger when the rankings are read again.
  const [others, setOthers] = useState<Playlist[]>();
  if (playlists && !others) {
    setOthers(drawSuggestions(playlist, playlists.filter((p) => p.playlist_id !== id && p.nb_tracks >= 2 && !doses.isResting(p.playlist_id))));
  }
  const first = playlist.placement_progress >= PODIUM_FROM ? rows?.[0]?.track.title : undefined;
  const size = (width - 2 * SIDE - 2 * GAP) / 3;
  return (
    <Stage
      actions={
        <>
          <Button title="See my ranking" onPress={() => router.replace({ pathname: "/ranking/[id]", params: { id } })} />
          <Button title="Keep going" kind="plain" onPress={onKeepGoing} />
        </>
      }
    >
      <Eyes ref={eyes} height={74} skin={me?.eyes_skin} style={styles.eyes} />
      <Words kind="title" style={styles.words}>
        Let {playlist.title} rest
      </Words>
      <Words quiet style={styles.words}>
        {first ? `Your first is ${first}` : `${plural(playlist.nb_comparisons, "duel")} so far`}
      </Words>
      <View style={styles.others}>
        {others?.map((other) => (
          <Pressable
            key={other.playlist_id}
            accessibilityRole="button"
            accessibilityLabel={`Rank ${other.title}`}
            onPress={() => router.replace({ pathname: "/duel/[id]", params: { id: other.playlist_id } })}
            style={({ pressed }) => [{ width: size }, pressed && styles.pressed]}
          >
            <Cover url={other.picture_med} size={size} corner={6} />
            <Words kind="small" numberOfLines={1} style={styles.name}>
              {other.title}
            </Words>
          </Pressable>
        ))}
      </View>
    </Stage>
  );
}

const styles = StyleSheet.create({
  eyes: { marginBottom: 14 },
  words: { textAlign: "center" },
  others: { flexDirection: "row", gap: GAP, paddingTop: 20 },
  name: { fontWeight: "600", paddingTop: 8 },
  pressed: { opacity: 0.6 },
});
