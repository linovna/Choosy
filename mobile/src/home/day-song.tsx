import type { SongOfTheDay } from "@choosy/shared/api";
import { heardNow } from "@choosy/shared/home-memory";
import { daySongLine } from "@choosy/shared/home-today";
import { t } from "@choosy/shared/i18n";
import { useMe } from "@choosy/shared/queries";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Face } from "@/design/face";
import { Fade } from "@/design/fade";
import { Dots, useIsLate } from "@/design/bars";
import { Icon } from "@/design/icon";
import { Part } from "@/design/part";
import { Ring } from "@/design/progress";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { player, usePreview, useSound } from "@/device/player";
import { pictureAt } from "@/device/site";
import { AFTER_PAGE } from "@/duel/music";
import { useIsShown } from "@/pages/pager";

const PLAY = 64;

/** One song, the same for everyone, over the whole width: its cover melts into the page. The line under it is about me. */
export function DaySong({ song }: { song: SongOfTheDay }) {
  const router = useRouter();
  const { data: me } = useMe();
  const { track, album_id, title, friend } = song;
  const isShown = useIsShown();
  useSound(isShown);
  const id = track.track_id;
  useEffect(() => {
    if (!isShown) return;
    const timer = setTimeout(() => player.prepareLast({ track_id: id, preview_url: null }), AFTER_PAGE);
    return () => clearTimeout(timer);
  }, [isShown, id]);
  const { status, progress } = usePreview(track.track_id);
  const isOn = status === "playing" || status === "loading";
  const isLate = useIsLate(status);
  const listen = () => {
    feel.touch();
    if (me) heardNow(me.user_id, track.track_id);
    player.toggle(track.track_id);
  };
  return (
    <Part title={t("Song of the day")}>
      <View style={styles.all}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("{title} by {artist}", { title: track.title, artist: track.artist })}
          accessibilityHint={t("See the album")}
          onPress={() => router.push({ pathname: "/album/[id]", params: { id: album_id, title, artist: track.artist, cover: track.cover_url ?? undefined } })}
          style={({ pressed }) => [StyleSheet.absoluteFill, pressed && styles.pressed]}
        >
          <Image source={track.cover_url ? pictureAt(track.cover_url) : null} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} accessible={false} />
          <Fade from={0} to={0.16} />
          <Fade from={1} to={0.25} />
        </Pressable>
        <View style={styles.low} pointerEvents="box-none">
          <View style={styles.words} pointerEvents="none">
            <Words kind="heading" numberOfLines={2} style={styles.title}>
              {track.title}
            </Words>
            <Words numberOfLines={1}>{track.artist}</Words>
            <View style={styles.why}>
              {friend && <Face person={friend} size={26} />}
              <Words kind="small" style={styles.grows}>
                {status === "error" ? t("Cannot be heard for now") : daySongLine(song)}
              </Words>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isOn ? t("Pause {title}", { title: track.title }) : t("Play {title}", { title: track.title })}
            accessibilityState={{ busy: status === "loading" }}
            onPress={listen}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Ring record={undefined} done={isOn ? progress : 0} size={PLAY + 10} thickness={3}>
              <View style={styles.play}>
                {isLate ? <Dots color={colors.page} /> : <Icon name={isOn ? "pause" : "play"} size={28} color={colors.page} />}
              </View>
            </Ring>
          </Pressable>
        </View>
      </View>
    </Part>
  );
}

const styles = StyleSheet.create({
  all: { height: 372, justifyContent: "flex-end" },
  low: { flexDirection: "row", alignItems: "flex-end", gap: 14, paddingHorizontal: SIDE },
  words: { flex: 1, minWidth: 0 },
  title: { fontSize: 32, lineHeight: 35, letterSpacing: -0.8 },
  why: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 34, paddingTop: 6 },
  grows: { flex: 1 },
  play: { width: PLAY, height: PLAY, borderRadius: PLAY / 2, alignItems: "center", justifyContent: "center", backgroundColor: colors.text },
  pressed: { opacity: 0.6 },
});
