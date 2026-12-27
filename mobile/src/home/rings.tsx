import type { Playlist, User } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { recordOf } from "@choosy/shared/ranking";
import { useRouter } from "expo-router";
import { memo } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { Cover } from "@/design/cover";
import { Face } from "@/design/face";
import { Four } from "@/design/four";
import { Held } from "@/design/held";
import { Icon } from "@/design/icon";
import { Shelf } from "@/design/part";
import { Ring } from "@/design/progress";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { keyOf, keyOfRanking, type Pick } from "@/music/coming";
import { useEntryChoices } from "@/music/entry";
import { goHome } from "@/pages/go-home";
import { stateOf } from "@/records/names";

const RING = 74;
const COVER = 60;

interface RingsProps {
  me: User;
  begun: Playlist[];
  /** For someone new, what was picked and has no duel yet. */
  waiting: Playlist[];
  /** The same, still being added. */
  coming: Pick[];
  mixed: Playlist[];
}

/** Me, a bit of everything, then what is left to finish, around its cover: a touch goes to its duels. At the end, more music. */
export function Rings({ me, begun, waiting, coming, mixed }: RingsProps) {
  const router = useRouter();
  const toMe = () => goHome(router, "Me"); // not shown
  return (
    <Shelf>
      <Pressable accessibilityRole="button" accessibilityLabel={t("My page")} onPress={toMe} style={({ pressed }) => [styles.ring, pressed && styles.pressed]}>
        <View style={styles.whole}>
          <Face person={me} size={RING - 6} />
        </View>
        <Words maxFontSizeMultiplier={1.2} style={[styles.name, styles.strong]}>
          {t("You")}
        </Words>
      </Pressable>
      {mixed.length > 0 && (
        <Pressable accessibilityRole="button" accessibilityLabel={t("Your mix: duels from all your music")} onPress={() => router.push("/mix")} style={({ pressed }) => [styles.ring, pressed && styles.pressed]}>
          <Ring record={undefined} done={1} size={RING}>
            <Four music={mixed} size={COVER} corner={COVER / 2} />
            <View style={styles.sign}>
              <Icon name="shuffle" size={17} />
            </View>
          </Ring>
          <Words maxFontSizeMultiplier={1.2} style={[styles.name, styles.strong]}>
            {t("Mix")}
          </Words>
        </Pressable>
      )}
      {begun.map((playlist) => (
        <Begun key={playlist.playlist_id} playlist={playlist} />
      ))}
      {/* Added, it takes its own place, without a jump. */}
      {[...waiting.map((playlist) => ({ key: keyOfRanking(playlist), playlist })), ...coming.map((pick) => ({ key: keyOf(pick), pick }))].map((of, i) => (
        <Animated.View key={of.key} entering={ZoomIn.delay(120 + i * 70).springify().damping(26).stiffness(260)}>
          {"pick" in of ? <Coming pick={of.pick} /> : <Begun playlist={of.playlist} />}
        </Animated.View>
      ))}
      <Pressable accessibilityRole="button" accessibilityLabel={t("Add music")} onPress={() => router.push("/by-heart")} style={({ pressed }) => [styles.ring, pressed && styles.pressed]}>
        <View style={[styles.whole, styles.add]}>
          <Icon name="plus" size={28} />
        </View>
        <Words quiet maxFontSizeMultiplier={1.2} style={styles.name}>
          {t("Add")}
        </Words>
      </Pressable>
    </Shelf>
  );
}

function Coming({ pick: { title, cover } }: { pick: Pick }) {
  return (
    <View accessible accessibilityLabel={t("{title}, being added", { title })} accessibilityState={{ busy: true }} style={styles.ring}>
      <Ring record={undefined} done={0} size={RING}>
        <Cover url={cover ?? null} size={COVER} corner={COVER / 2} style={styles.pale} />
        <ActivityIndicator color={colors.text} style={styles.wait} />
      </Ring>
      <Words quiet maxFontSizeMultiplier={1.2} numberOfLines={1} style={styles.name}>
        {title}
      </Words>
    </View>
  );
}

const Begun = memo(function Begun({ playlist }: { playlist: Playlist }) {
  const choices = useEntryChoices(playlist);
  const { record, progress } = recordOf(playlist);
  return (
    <Held href={`/duel/${playlist.playlist_id}`} choices={choices} title={playlist.title} style={styles.ring}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${playlist.title}, ${stateOf(playlist)}`} style={({ pressed }) => pressed && styles.pressed}>
        <Ring record={record} done={playlist.nb_comparisons === 0 ? 0 : Math.max(0.04, progress)} size={RING}>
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
  whole: { width: RING, height: RING, borderRadius: RING / 2, alignItems: "center", justifyContent: "center" },
  add: { borderWidth: 2, borderStyle: "dashed", borderColor: colors.empty },
  pale: { opacity: 0.35 },
  wait: { position: "absolute" },
  pressed: { transform: [{ scale: 0.94 }] },
  sign: { position: "absolute", width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: colors.page },
  name: { fontSize: 13, lineHeight: 17, paddingTop: 6, textAlign: "center" },
  strong: { fontWeight: "700" },
});
