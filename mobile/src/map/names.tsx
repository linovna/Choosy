import type { Person, TasteMap, User } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import type { Frame, Someone, Spot } from "@choosy/shared/taste-map";
import type { Camera } from "@choosy/shared/taste-map-camera";
import { memo, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut, useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { Face } from "@/design/face";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

export const FRIEND = 30;
const ME = 44;
/** Wide enough for the longest name on its line. */
const ROOM = 140;

interface Pinned {
  framed: Frame;
  width: number;
  height: number;
  camera: SharedValue<Camera>;
}

/** Kept over its place as the map moves. */
function Pin({ spot, framed: { place }, width, height, camera, isOver = false, children }: Pinned & { spot: Spot; isOver?: boolean; children: ReactNode }) {
  const { left, top } = place(spot);
  const [x, y] = [left * width, top * height];
  const moves = useAnimatedStyle(() => {
    const { zoom, x: dx, y: dy } = camera.value;
    return { transform: [{ translateX: x * zoom + dx - ROOM / 2 }, { translateY: y * zoom + dy - ROOM / 2 }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.pin, isOver && styles.over, moves]}>
      {children}
    </Animated.View>
  );
}

/** The artists that name the parts of the map, my friends, and me. The map itself hears the fingers. */
export const Names = memo(function Names({ landmarks, friends, me, user, chosen, onFriend, ...pinned }: Pinned & Pick<TasteMap, "landmarks" | "friends" | "me"> & { user: User; chosen?: string; onFriend: (friend: TasteMap["friends"][number]) => void }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {landmarks.map((landmark) => (
        <Pin key={landmark.name} spot={landmark} {...pinned}>
          <Animated.View entering={FadeIn.duration(400)} exiting={FadeOut.duration(200)} style={styles.landmark}>
            <Words kind="heading" maxFontSizeMultiplier={1.2} style={styles.artist}>
              {landmark.name}
            </Words>
          </Animated.View>
        </Pin>
      ))}
      {friends.map((friend) => (
        <Pin key={friend.user_id} spot={friend} isOver={friend.code === chosen} {...pinned}>
          <View accessible accessibilityRole="button" accessibilityLabel={friend.username} onAccessibilityTap={() => onFriend(friend)} style={[styles.face, friend.code === chosen && styles.chosen]}>
            <Face person={friend} size={FRIEND} />
          </View>
        </Pin>
      ))}
      {me && (
        <Pin spot={me} isOver {...pinned}>
          <View accessible accessibilityLabel={t("You")} style={[styles.face, styles.me]}>
            <Face person={user} size={ME} />
          </View>
        </Pin>
      )}
    </View>
  );
});

/** The dot that was touched, in a ring. Someone who may not be named says so. */
export function Ring({ someone, ...pinned }: Pinned & { someone: Someone | (Spot & { person: Pick<Person, "username"> }) }) {
  return (
    <Pin spot={someone} isOver {...pinned}>
      <Animated.View entering={FadeIn.duration(150)} style={styles.ring} />
      {!someone.person && (
        <Animated.View entering={FadeIn.duration(150)} style={styles.said}>
          <Words kind="small" style={styles.why}>
            {t("Private profile")}
          </Words>
        </Animated.View>
      )}
    </Pin>
  );
}

const styles = StyleSheet.create({
  pin: { position: "absolute", width: ROOM, height: ROOM, alignItems: "center", justifyContent: "center" },
  over: { zIndex: 1 },
  landmark: { maxWidth: ROOM, paddingVertical: 3, paddingHorizontal: 9, borderRadius: 12, backgroundColor: "rgba(15, 13, 19, 0.5)" },
  artist: { fontSize: 14, lineHeight: 17, textAlign: "center" },
  face: { borderRadius: ME, boxShadow: `0 0 0 2px ${colors.page}` },
  chosen: { boxShadow: "0 0 0 2.5px white" },
  me: { boxShadow: "0 0 0 3px white" },
  ring: { width: 28, height: 28, borderRadius: 14, borderWidth: 2.5, borderColor: colors.text },
  said: { position: "absolute", bottom: ROOM / 2 + 20, paddingVertical: 5, paddingHorizontal: 11, borderRadius: 14, backgroundColor: colors.text },
  why: { color: colors.page, fontWeight: "600" },
});
