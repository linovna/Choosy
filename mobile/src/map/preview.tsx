import { verdict } from "@choosy/shared/compatibility";
import { percent, plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { profileQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { SlideInDown, SlideOutDown, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { useInRoom } from "@/design/room";
import { Button } from "@/design/button";
import { Face } from "@/design/face";
import { colors, spring } from "@/design/theme";
import { Words } from "@/design/words";
import { AskButton } from "@/people/ask";
import { ComparedSong } from "@/ranking/compared-song";

/** From here, it was pulled down to go. */
const LEAVES = 60;

/** Who was touched on the map, which stays alive behind: this is not a sheet of the system, which would hold it still. Pulled down, it goes. */
export function Preview({ code, username, onClose, onTall }: { code: string; username: string; onClose: () => void; onTall: (height: number) => void }) {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const inRoom = useInRoom();
  const { data, error } = useQuery(profileQuery(code));
  const down = useSharedValue(0);
  const follows = useAnimatedStyle(() => ({ transform: [{ translateY: down.value }] }));
  const pull = Gesture.Pan()
    .activeOffsetY([-12, 12])
    .onChange(({ translationY }) => down.set(translationY > 0 ? translationY : translationY / 8))
    .onEnd(({ translationY, velocityY }) => {
      if (translationY > LEAVES || velocityY > 700) scheduleOnRN(onClose);
      else down.set(withSpring(0, spring));
    });
  const compatibility = data?.hidden === false ? data.compatibility : null;
  const shared = data?.hidden === false ? data.mutual_friends.length : 0;
  // What says the most of us two: what we share when we are alike, what divides us when we are not.
  const song = compatibility && (compatibility.score < 0.5 ? (compatibility.disagreements[0] ?? compatibility.both_love[0]) : (compatibility.both_love[0] ?? compatibility.disagreements[0]));
  const why = song && (song === compatibility?.both_love[0] ? t("You both love") : t("You disagree on"));
  const about = error ? error.message : data?.hidden ? t("Private profile") : compatibility ? verdict(compatibility.score) : data?.relation !== "friends" && shared > 0 ? t("{friends} in common", { friends: plural(shared, "friend") }) : t("Nothing in common yet");
  return (
    <GestureDetector gesture={pull}>
      <Animated.View entering={SlideInDown.duration(280)} exiting={SlideOutDown.duration(200)} style={[styles.all, inRoom]} onLayout={({ nativeEvent }) => onTall(nativeEvent.layout.height)} accessibilityViewIsModal={false}>
        <Animated.View style={[styles.card, { paddingBottom: bottom + 8 }, follows]}>
          <View style={styles.grabber} />
          <View style={styles.who}>
            {data ? <Face person={data.user} size={58} /> : <View style={styles.face} />}
            <View style={styles.words}>
              <Words kind="heading" numberOfLines={1} style={styles.name}>
                {username}
              </Words>
              {(data || error) && <Words quiet>{about}</Words>}
            </View>
            {compatibility ? (
              <Words kind="title" maxFontSizeMultiplier={1.1}>
                {percent(compatibility.score)}
              </Words>
            ) : (
              data && data.relation !== "friends" && data.relation !== "self" && <AskButton person={data.user} />
            )}
          </View>
          {!data && !error && <ActivityIndicator color={colors.text} />}
          {song && (
            <View>
              <Words kind="small" quiet>
                {why}
              </Words>
              <ComparedSong song={song} name={username} />
            </View>
          )}
          {data && !data.hidden && <Button kind="white" title={t("See their page")} label={t("See the page of {name}", { name: username })} onPress={() => router.push({ pathname: "/person/[code]", params: { code } })} />}
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  all: { position: "absolute", bottom: 0 },
  // Longer than the screen, for nothing to show under it as it is pulled up.
  card: { gap: 14, marginBottom: -40, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingTop: 10, paddingHorizontal: 20, borderBottomWidth: 40, borderBottomColor: colors.sheet, backgroundColor: colors.sheet, boxShadow: "0 -8px 30px rgba(0, 0, 0, 0.5)" },
  grabber: { alignSelf: "center", width: 38, height: 5, borderRadius: 3, backgroundColor: "rgba(255, 255, 255, 0.3)" },
  who: { flexDirection: "row", alignItems: "center", gap: 14 },
  face: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.line },
  words: { flex: 1, minWidth: 0 },
  name: { fontSize: 24, lineHeight: 29 },
});
