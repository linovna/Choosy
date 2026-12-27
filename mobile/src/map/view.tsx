import type { FriendOnMap, TasteMap, User } from "@choosy/shared/api";
import { exact, tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { frame, nearest, readable, type Someone, type Spot } from "@choosy/shared/taste-map";
import { centred, moved, room, within, WHOLE, zoomed, type Camera } from "@choosy/shared/taste-map-camera";
import { closestOf, dotsShown, useSquares } from "@choosy/shared/taste-squares";
import { placesOf } from "@choosy/shared/taste-terrain";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector, type LegacyGestureStateManager, type GestureTouchEvent } from "react-native-gesture-handler";
import Animated, { Easing, FadeIn, FadeOut, useAnimatedReaction, useDerivedValue, useReducedMotion, useSharedValue, withDecay, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { useInRoom } from "@/design/room";
import { Face } from "@/design/face";
import { Fade } from "@/design/fade";
import { Glass } from "@/design/glass";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { MapCanvas } from "@/map/canvas";
import { groundOf, type Ground } from "@/map/ground";
import { FRIEND, Names, Ring } from "@/map/names";
import { Preview } from "@/map/preview";
import { Rarity } from "@/map/rarity";
import { OVER_HEAD } from "@/pages/over";

/** Close enough for the dots to be seen, and touched. */
const CLOSE = 2.4;
/** How far from someone a finger still means them. */
const REACH = 24;
/** Opened on me and as many of my friends, the closest. */
const AROUND_ME = 4;
/** The words take the top of the screen: I am a little under its middle. */
const LOWER = 0.1;

type Chosen = Spot & { person: { code: string; username: string } };

/** Everyone, by taste, under the fingers: first on me and those around me, with what the map says of my taste. */
export function MapView({ map, user }: { map: TasteMap; user: User }) {
  const { me, friends, landmarks, crowd, levels } = map;
  const { width, height } = useWindowDimensions();
  const inRoom = useInRoom();
  const { top, bottom } = useSafeAreaInsets();
  const isStill = useReducedMotion();
  const { framed, size } = useMemo(() => {
    const spots = [...placesOf(crowd), ...(me ? [me] : [])];
    const framed = frame(spots, width, height, 24, 120);
    const places = spots.map(framed.place);
    const [left, right] = [Math.min(...places.map((p) => p.left)), Math.max(...places.map((p) => p.left))];
    const [top, bottom] = [Math.min(...places.map((p) => p.top)), Math.max(...places.map((p) => p.top))];
    return { framed, size: { width, height, closest: closestOf(levels), land: { left, right, top, bottom } } };
  }, [crowd, me, width, height, levels]);
  const { place, scale } = framed;
  const { squares, follow } = useSquares(map, framed, size);

  const home = useMemo((): Camera => {
    if (!me) return WHOLE;
    const far = friends.map(({ x, y }) => Math.hypot(x - me.x, y - me.y) * scale).sort((a, b) => a - b);
    const last = far[Math.min(AROUND_ME, far.length) - 1];
    const zoom = Math.min(4.5, Math.max(CLOSE, last ? (0.4 * width) / last : CLOSE));
    return moved(centred(place(me), zoom, size), 0, LOWER * height, size);
  }, [me, friends, place, scale, size, width, height]);
  const start = useMemo(() => (me && !isStill ? within({ zoom: 0.62 * home.zoom, x: width / 2 - 0.62 * (width / 2 - home.x), y: height / 2 - 0.62 * (height / 2 - home.y) }, size) : home), [me, isStill, home, width, height, size]);
  const [zoom, x, y] = [useSharedValue(start.zoom), useSharedValue(start.x), useSharedValue(start.y)];
  const camera = useDerivedValue(() => ({ zoom: zoom.value, x: x.value, y: y.value }));
  /** Goes there, or is there at once for who asked for less movement. */
  const look = useCallback(
    (to: Camera, duration = 550) => {
      const how = { duration: isStill ? 0 : duration, easing: Easing.out(Easing.cubic) };
      zoom.set(withTiming(to.zoom, how));
      x.set(withTiming(to.x, how));
      y.set(withTiming(to.y, how));
    },
    [isStill, zoom, x, y],
  );

  // It takes a moment: the screen has slid in by then, and the faces are there.
  const [ground, setGround] = useState<Ground>();
  useEffect(() => {
    const slid = setTimeout(() => setGround(groundOf(crowd)), 400);
    return () => clearTimeout(slid);
  }, [crowd]);
  const isReady = ground !== undefined;
  useEffect(() => {
    if (isReady) look(home, 1100);
  }, [isReady, look, home]);

  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [nameless, setNameless] = useState<Someone | null>(null);
  const [isSaid, setSaid] = useState(me !== null);
  // Names follow the zoom by steps: choosing them for each picture would cost more than drawing it.
  const [closeness, setCloseness] = useState(home.zoom);
  const step = useCallback(
    (at: Camera) => {
      setCloseness(2 ** (Math.round(Math.log2(at.zoom) * 3) / 3));
      follow(at);
    },
    [follow],
  );
  useAnimatedReaction(
    () => [Math.round(Math.log2(zoom.value) * 3), Math.round(x.value / 90), Math.round(y.value / 90)],
    (now, before) => {
      if (!before || now.some((value, i) => value !== before[i])) scheduleOnRN(step, camera.value);
    },
  );
  const named = useMemo(() => {
    const closer = (spot: Spot) => {
      const { left, top } = place(spot);
      return { left: left * closeness, top: top * closeness };
    };
    return readable(landmarks, me ? [me, ...friends] : friends, closer, width, height);
  }, [landmarks, friends, me, place, closeness, width, height]);

  const choose = (someone: Chosen, from = camera.get()) => {
    feel.touch();
    setNameless(null);
    setSaid(false);
    setChosen(someone);
    // Out from under what comes at the bottom.
    look(moved(centred(place(someone), Math.max(from.zoom, CLOSE), size), 0, -0.16 * height, size));
  };
  const onFriend = (friend: FriendOnMap) => choose({ x: friend.x, y: friend.y, person: friend });
  const touched = (at: { x: number; y: number }, from: Camera) => {
    const friend = nearest(friends, at, FRIEND / 2 + 8, place, from, size);
    if (friend) return onFriend(friend);
    if (dotsShown(from.zoom) < 0.5) return look(zoomed(from, CLOSE / from.zoom, at, size));
    const seen = squares.filter(({ level }) => dotsShown(from.zoom, level) >= 0.5).flatMap(({ people }) => people);
    const someone = nearest(seen, at, REACH, place, from, size);
    if (someone?.person) return choose({ ...someone, person: someone.person }, from);
    setChosen(null);
    setNameless(someone);
  };
  const isMoved = () => setSaid(false);

  // Not `camera`, which is only up to date once the picture is drawn: two fingers move it and bring it closer in the same one.
  const now = (): Camera => {
    "worklet";
    return { zoom: zoom.value, x: x.value, y: y.value };
  };
  const set = (to: Camera) => {
    "worklet";
    zoom.set(to.zoom);
    x.set(to.x);
    y.set(to.y);
  };
  // Two fingers that come closer keep the same middle: it would pass for a touch there.
  const onlyOne = (event: GestureTouchEvent, touch: LegacyGestureStateManager) => {
    "worklet";
    if (event.numberOfTouches > 1) touch.fail();
  };
  const hadTwo = useSharedValue(false);
  const drag = Gesture.Pan()
    .averageTouches(true)
    .onBegin(() => hadTwo.set(false))
    .onStart(() => scheduleOnRN(isMoved))
    .onChange(({ changeX, changeY }) => set(moved(now(), changeX, changeY, size)))
    .onEnd(({ velocityX, velocityY }) => {
      // The first of two fingers to leave looks like a throw.
      if (hadTwo.value) return;
      x.set(withDecay({ velocity: velocityX, clamp: room(zoom.value, width, size.land.left, size.land.right) }));
      y.set(withDecay({ velocity: velocityY, clamp: room(zoom.value, height, size.land.top, size.land.bottom) }));
    });
  const pinch = Gesture.Pinch()
    .onStart(() => {
      hadTwo.set(true);
      scheduleOnRN(isMoved);
    })
    .onChange(({ scaleChange, focalX, focalY }) => set(zoomed(now(), scaleChange, { x: focalX, y: focalY }, size)));
  const twice = Gesture.Tap()
    .numberOfTaps(2)
    .maxDuration(250)
    .maxDistance(12)
    .onTouchesDown(onlyOne)
    .onEnd((at) => scheduleOnRN(look, zoomed(now(), 2, at, size), 350));
  const once = Gesture.Tap()
    .maxDistance(12)
    .onTouchesDown(onlyOne)
    .onEnd((at) => scheduleOnRN(touched, { x: at.x, y: at.y }, now()));
  const hand = Gesture.Simultaneous(drag, pinch, Gesture.Exclusive(twice, once));

  const pinned = { framed, width, height, camera };
  const [tall, setTall] = useState(0);
  return (
    <>
      <GestureDetector gesture={hand}>
        <View style={styles.all} accessibilityLabel={tn(map.nb_people, "{n} person, placed by taste", "{n} people, placed by taste", {}, exact)}>
          {ground && (
            <Animated.View entering={FadeIn.duration(700)} style={styles.all}>
              <MapCanvas ground={ground} framed={framed} width={width} height={height} squares={squares} camera={camera} />
            </Animated.View>
          )}
          <Names landmarks={named} friends={friends} me={me} user={user} chosen={chosen?.person.code} onFriend={onFriend} {...pinned} />
          {chosen && !friends.some(({ code }) => code === chosen.person.code) && <Ring key={chosen.person.code} someone={chosen} {...pinned} />}
          {nameless && <Ring key={`${nameless.x} ${nameless.y}`} someone={nameless} {...pinned} />}
        </View>
      </GestureDetector>
      <View pointerEvents="none" style={[styles.head, { height: top + OVER_HEAD + 20 }]}>
        <Fade from={0.4} to={1} />
      </View>
      {isSaid && (
        <Animated.View entering={FadeIn.duration(500)} exiting={FadeOut.duration(250)} pointerEvents="box-none" style={[styles.said, { paddingTop: top + OVER_HEAD + 12 }]}>
          <Fade from={0.72} to={1} />
          <View pointerEvents="box-none" style={inRoom}>
            <Rarity map={map} user={user} width={inRoom.width} onFriend={onFriend} />
          </View>
        </Animated.View>
      )}
      {!me && !chosen && (
        <View pointerEvents="none" style={[styles.said, { paddingTop: top + OVER_HEAD + 12 }]}>
          <Fade from={0.72} to={1} />
          <Words kind="heading" style={styles.none}>
            {t("Rank an album or two to find your place among them")}
          </Words>
        </View>
      )}
      {me && !isSaid && (
        <Animated.View entering={FadeIn} exiting={FadeOut} style={[styles.find, { left: inRoom.marginLeft + 16, bottom: chosen ? tall + 14 : bottom + 16 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("Find me")}
            onPress={() => {
              setChosen(null);
              setNameless(null);
              setSaid(true);
              look(home);
            }}
          >
            <Glass style={styles.finds}>
              <Face person={user} size={28} />
              <Words kind="strong">{t("Find me")}</Words>
            </Glass>
          </Pressable>
        </Animated.View>
      )}
      {chosen && <Preview key={chosen.person.code} code={chosen.person.code} username={chosen.person.username} onClose={() => setChosen(null)} onTall={setTall} />}
    </>
  );
}

const styles = StyleSheet.create({
  all: { ...StyleSheet.absoluteFill, overflow: "hidden" },
  head: { position: "absolute", top: 0, left: 0, right: 0 },
  said: { position: "absolute", top: 0, left: 0, right: 0, paddingBottom: 56 },
  none: { paddingHorizontal: 20 },
  find: { position: "absolute" },
  finds: { flexDirection: "row", alignItems: "center", gap: 9, height: 44, paddingLeft: 8, paddingRight: 18, borderRadius: 22, overflow: "hidden" },
});
