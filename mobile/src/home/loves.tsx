import type { LovedSong } from "@choosy/shared/api";
import { heardNow } from "@choosy/shared/home-memory";
import { t } from "@choosy/shared/i18n";
import { useMe } from "@choosy/shared/queries";
import { useRouter, type Href } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { LittleButton } from "@/design/button";
import { Cover } from "@/design/cover";
import { Held } from "@/design/held";
import { Dots, useIsLate } from "@/design/bars";
import { Icon } from "@/design/icon";
import { Part, Tile } from "@/design/part";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { player, usePreview, useSound } from "@/device/player";
import { notInterested } from "@/home/from-friends";
import { useIsShown } from "@/pages/pager";
import { FaceTo } from "@/people/face-to";

const COVER = 118;
const PLAY = 56;

/** The favourite song of a friend, in music that I do not have: it is heard here. */
export function Loves({ song, onPutAway }: { song: LovedSong; onPutAway: () => void }) {
  const router = useRouter();
  const { data: me } = useMe();
  const { friend, track, kind, deezer_id, title, playlist_id } = song;
  useSound(useIsShown());
  const { status, progress } = usePreview(track.track_id);
  const isOn = status === "playing" || status === "loading";
  const isLate = useIsLate(status);
  const href: Href =
    kind === "album" ? { pathname: "/album/[id]", params: { id: deezer_id, title, artist: track.artist, cover: track.cover_url ?? undefined } } : { pathname: "/ranking/[id]", params: { id: playlist_id } };
  const listen = () => {
    feel.touch();
    if (me) heardNow(me.user_id, track.track_id);
    player.toggle(track.track_id, track.preview_url);
  };
  return (
    <Part title={t("{name} loves this one", { name: friend.username })}>
      <Held href={href} choices={[notInterested(onPutAway)]} title={`${track.title}, ${track.artist}`}>
        {/* The touch comes from `Held`. What it holds is found one by one by a screen reader. */}
        <Tile url={track.cover_url} accessible={false} style={styles.tile}>
          <View style={styles.song}>
            <View>
              <Cover url={track.cover_url} size={COVER} corner={6} />
              <View style={styles.face}>
                <FaceTo person={friend} size={44} />
              </View>
            </View>
            <View style={styles.words}>
              <Words kind="heading" numberOfLines={3} style={styles.title}>
                {track.title}
              </Words>
              <Words kind="small" quiet numberOfLines={1} style={styles.artist}>
                {track.artist}
              </Words>
            </View>
          </View>
          <View style={styles.under}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isOn ? t("Pause {title}", { title: track.title }) : t("Play {title}", { title: track.title })}
              accessibilityState={{ busy: status === "loading" }}
              onPress={listen}
              style={({ pressed }) => [styles.play, pressed && styles.pressed]}
            >
              {isLate ? <Dots color={colors.page} /> : <Icon name={isOn ? "pause" : "play"} size={26} color={colors.page} />}
            </Pressable>
            {status === "error" ? (
              <Words kind="small" quiet style={styles.grows}>
                {t("Cannot be heard for now")}
              </Words>
            ) : (
              <View style={[styles.grows, styles.bar]} accessible={false} importantForAccessibility="no-hide-descendants">
                <View style={[styles.done, { width: `${progress * 100}%` }]} />
              </View>
            )}
            <LittleButton title={kind === "album" ? t("See the album") : t("See the playlist")} kind="calm" onPress={() => router.push(href)} />
          </View>
        </Tile>
      </Held>
    </Part>
  );
}

const styles = StyleSheet.create({
  tile: { padding: 20 },
  song: { flexDirection: "row", alignItems: "center", gap: 24 },
  face: { position: "absolute", right: -12, bottom: -10, borderRadius: 25, borderWidth: 3, borderColor: "#17141d" },
  words: { flex: 1, minWidth: 0 },
  title: { fontSize: 24, lineHeight: 27, letterSpacing: -0.6 },
  artist: { paddingTop: 5 },
  under: { flexDirection: "row", alignItems: "center", gap: 14, paddingTop: 26 },
  play: { width: PLAY, height: PLAY, borderRadius: PLAY / 2, alignItems: "center", justifyContent: "center", backgroundColor: colors.text },
  pressed: { opacity: 0.6 },
  grows: { flex: 1 },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.empty, overflow: "hidden" },
  done: { height: "100%", borderRadius: 2, backgroundColor: colors.text },
});
