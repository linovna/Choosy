import type { Playlist } from "@choosy/shared/api";
import { doses, isFirstSet } from "@choosy/shared/doses";
import { t } from "@choosy/shared/i18n";
import { playlistsQuery, tracksQuery, useMe } from "@choosy/shared/queries";
import { PODIUM_FROM, recordOf } from "@choosy/shared/ranking";
import { drawSuggestions } from "@choosy/shared/suggestions";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { goHome } from "@/pages/go-home";
import { useRoom } from "@/design/room";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { Stage } from "@/duel/stage";
import { Eyes, type EyesHandle } from "@/mascot/eyes";
import { NewSkins } from "@/records/new-skins";

const GAP = 14;

/** Enough of this ranking for now: something else is suggested, and one can still go on. */
export function Rest({ playlist, onKeepGoing }: { playlist: Playlist; onKeepGoing: () => void }) {
  const router = useRouter();
  const width = useRoom();
  const { data: me } = useMe();
  const { data: rows } = useQuery(tracksQuery(playlist.playlist_id));
  const { data: playlists } = useQuery(playlistsQuery);
  const eyes = useRef<EyesHandle>(null);
  const { playlist_id: id } = playlist;
  const toSearch = () => goHome(router, "Search"); // not shown
  useEffect(() => {
    eyes.current?.play("suggest");
  }, [id]);
  // What has its last record has nothing left to win. Drawn once: they must not change under the finger when the rankings are read again.
  const [others, setOthers] = useState<Playlist[]>();
  const [isFirst, setIsFirst] = useState<boolean>();
  useEffect(() => {
    if (isFirst === false) doses.done(id);
  }, [id, isFirst]);
  if (playlists && !others) {
    setIsFirst(isFirstSet(playlist, playlists));
    setOthers(drawSuggestions(playlist, playlists.filter((p) => p.playlist_id !== id && p.nb_tracks >= 2 && recordOf(p).next && !doses.isResting(p.playlist_id))));
  }
  const first = playlist.placement_progress >= PODIUM_FROM ? rows?.[0]?.track.title : undefined;
  const size = (width - 2 * SIDE - 2 * GAP) / 3;
  return (
    <Stage
      actions={
        <>
          <Button title={t("See my ranking")} onPress={() => router.replace({ pathname: "/ranking/[id]", params: { id } })} />
          <Button title={t("Keep going")} kind="plain" onPress={onKeepGoing} />
        </>
      }
    >
      <Eyes ref={eyes} height={74} skin={me?.eyes_skin} style={styles.eyes} />
      <Words kind="title" style={styles.words}>
        {isFirst ? t("A good start") : t("Let {title} rest", { title: playlist.title })}
      </Words>
      <Words quiet style={styles.words}>
        {isFirst ? t("A few duels at a time are enough: your ranking gets more precise each time you come back.") : t("Fresh ears choose better.")}
        {first && ` ${t("Your number one so far: {title}.", { title: first })}`}
      </Words>
      <NewSkins />
      <View style={styles.others}>
        {others?.length === 0 && <Button title={t("Rank another album")} kind="calm" onPress={toSearch} />}
        {others?.map((other) => (
          <Pressable
            key={other.playlist_id}
            accessibilityRole="button"
            accessibilityLabel={t("Rank {title}", { title: other.title })}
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
