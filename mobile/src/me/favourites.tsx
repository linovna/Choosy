import type { Profile, Track } from "@choosy/shared/api";
import { isWaiting } from "@choosy/shared/final";
import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { finalQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { useRoom } from "@/design/room";
import { Bars } from "@/design/bars";
import { Cover } from "@/design/cover";
import { Icon } from "@/design/icon";
import { Part, Tile } from "@/design/part";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { player, usePreviewStatus } from "@/device/player";

const GAP = 10;

/** The five songs I love most: the first one large, in its own light, and the others under it. A touch plays them. */
export function MyFavourites({ songs }: { songs: Profile["favourites"] }) {
  const router = useRouter();
  const { data: final } = useQuery(finalQuery);
  if (songs.length === 0) return null;
  const more = final && final.rankings_needed === 0 ? { title: isWaiting(final) ? t("Play the final") : t("Replay the final"), onPress: () => router.push("/final") } : undefined;
  return (
    <Part title={t("My favourites")} more={more}>
      <Five songs={songs} />
      {final && final.rankings_needed > 0 && (
        <Words kind="small" quiet style={styles.closed}>
          {tn(final.rankings_needed, "Rank one more album to choose them in a final.", "Rank {n} more albums to choose them in a final.")}
        </Words>
      )}
    </Part>
  );
}

export function Five({ songs: [first, ...others], isMine = true }: { songs: Track[]; isMine?: boolean }) {
  const width = useRoom();
  const size = Math.floor((width - 2 * SIDE - 3 * GAP) / 4);
  if (!first) return null;
  return (
    <>
      <First track={first} isMine={isMine} />
      <View style={styles.others}>
        {others.slice(0, 4).map((track, i) => (
          <Other key={track.track_id} track={track} place={i + 2} size={size} />
        ))}
      </View>
    </>
  );
}

function useHeard({ track_id, preview_url }: Track) {
  const status = usePreviewStatus(track_id);
  const isHeard = status === "playing" || status === "loading";
  const toggle = () => {
    feel.touch();
    player.toggle(track_id, preview_url);
  };
  return { isHeard, toggle, hint: isHeard ? t("Stops it") : t("Plays it") };
}

function First({ track, isMine }: { track: Track; isMine: boolean }) {
  const { isHeard, toggle, hint } = useHeard(track);
  return (
    <Tile url={track.cover_url} accessibilityLabel={t(isMine ? "My number one: {title}, {artist}" : "Your number one: {title}, {artist}", { title: track.title, artist: track.artist })} accessibilityHint={hint} onPress={toggle} style={styles.first}>
      <View>
        <Cover url={track.cover_url} size={128} corner={6} />
        {isHeard ? <Heard /> : <Plays />}
      </View>
      <View style={styles.words}>
        <Words kind="small" quiet>
          {isMine ? t("My number one") : t("Your number one")}
        </Words>
        <Words kind="heading" numberOfLines={3} style={styles.large}>
          {track.title}
        </Words>
        <Words kind="small" numberOfLines={1}>
          {track.artist}
        </Words>
      </View>
    </Tile>
  );
}

function Other({ track, place, size }: { track: Track; place: number; size: number }) {
  const { isHeard, toggle, hint } = useHeard(track);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${place}. ${track.title}, ${track.artist}`} accessibilityHint={hint} onPress={toggle} style={({ pressed }) => [{ width: size }, pressed && styles.pressed]}>
      <Cover url={track.cover_url} size={size} corner={5} />
      {isHeard && <Heard top={size - 34} />}
      <Words quiet maxFontSizeMultiplier={1.2} style={[styles.title, styles.place]}>
        {place}
      </Words>
      <Words numberOfLines={2} maxFontSizeMultiplier={1.2} style={styles.title}>
        {track.title}
      </Words>
    </Pressable>
  );
}

const Heard = ({ top }: { top?: number }) => (
  <View style={[styles.heard, top === undefined ? { bottom: 8 } : { top }]}>
    <Bars />
  </View>
);

/** Says once, on the largest, what a touch does to all of them. */
const Plays = () => (
  <View style={[styles.heard, { bottom: 8 }]}>
    <Icon name="play" size={18} />
  </View>
);

const styles = StyleSheet.create({
  first: { flexDirection: "row", alignItems: "center", gap: 18, padding: 14 },
  words: { flex: 1, minWidth: 0, gap: 4 },
  large: { fontSize: 27, lineHeight: 31, letterSpacing: -0.6 },
  others: { flexDirection: "row", gap: GAP, paddingTop: 14, paddingHorizontal: SIDE },
  place: { paddingTop: 6 },
  title: { fontSize: 13.5, lineHeight: 17, fontWeight: "600" },
  pressed: { opacity: 0.6 },
  heard: { position: "absolute", right: 8, padding: 6, borderRadius: 10, backgroundColor: "rgba(15, 13, 19, 0.7)" },
  closed: { paddingTop: 12, paddingHorizontal: SIDE },
});
