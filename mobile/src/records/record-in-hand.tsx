import { AT_REST, posed, staged, type Pose } from "@choosy/shared/trophies/moment";
import { MOTIONS } from "@choosy/shared/trophies/motions";
import { nextAct, svgOf, titleOfWorn, trophyStage } from "@choosy/shared/trophies/skins";
import { Canvas, ColorMatrix, createPicture, Group, Image, LinearGradient, Paint, Picture, Rect, vec, type SkPicture } from "@shopify/react-native-skia";
import { useIsFocused } from "expo-router";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { cancelAnimation, Easing, useAnimatedReaction, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { feel } from "@/device/feel";
import { Brilliance, SHINES, Sparks } from "@/records/brilliance";
import { paintSvg, recordImage, type RecordOf } from "@/records/picture";
import { useTilt } from "@/records/tilt";

/** How far it leans, in degrees, and how many points the finger moves for each. */
const MOST = 50;
const POINTS = 3;
/** Kept around the record: it comes closer as it leans, and some scenes go past its sides. */
const ROOM = 0.35;
const RADIAN = Math.PI / 180;
/** What it does once let go: past its place, then back. */
const LET_GO = { stiffness: 170, damping: 11, mass: 1 } as const;

const IN_PLACE: Pose & { around: [number, number] } = { ...AT_REST, around: [0.5, 0.5] };

interface InHandProps extends RecordOf {
  size: number;
  /** It only answers a touch: a finger that slides over it moves the page. Another skin plays its scene as it comes. */
  isOnShow?: boolean;
  /** For the workshop: how long each picture of a scene took to make, in ms. */
  onTimed?: (all: number[]) => void;
}

/** A record that one holds: it leans under the finger, the light slides on it, as it does when the phone tilts, and a touch plays the scene of its skin. */
export function RecordInHand({ size, record, skin, ranking, tint, isOnShow = false, onTimed }: InHandProps) {
  const whole = size * (1 + 2 * ROOM);
  const corner = (whole - size) / 2;
  const image = useMemo(() => recordImage({ record, skin, ranking, tint }, size), [record, skin, ranking, tint, size]);
  const lean = useSharedValue({ x: 0, y: 0 });
  const isStill = useReducedMotion();
  /** Under another screen, it does not follow the phone and does not shine. */
  const isSeen = useIsFocused();
  const tilt = useSharedValue({ x: 0, y: 0 });
  /** How it is to the light: leant by the finger, or with the phone. */
  const to = useDerivedValue(() => ({ x: lean.value.x + tilt.value.x, y: lean.value.y + tilt.value.y }));
  /** From 0 to 1, while a diamond shines. */
  const shining = useSharedValue(0);
  const scene = useSharedValue<SkPicture | null>(null);
  /** How the whole of it moves, around a point of it: most skins do, besides their scene or without one. */
  const pose = useSharedValue<Pose & { around: [number, number] }>(IN_PLACE);
  /** The next picture of the scene, while one plays. */
  const frame = useSharedValue(0);

  const stop = useCallback(() => {
    cancelAnimationFrame(frame.get());
    frame.set(0);
    scene.set(null);
    pose.set(IN_PLACE);
    cancelAnimation(shining);
    shining.set(0);
  }, [scene, frame, pose, shining]);
  // Another record in the hand: the scene of the one before stops.
  useEffect(() => stop, [stop, image]);

  const play = useCallback(() => {
    if (frame.get() || isStill) return;
    const act = nextAct(skin, { record, ranking });
    const motion = MOTIONS[act.motion];
    if (record === "diamond" && !act.calm) shining.set(withDelay(motion.ms * 0.2, withTiming(1, { duration: SHINES, easing: Easing.linear }, () => shining.set(0))));
    const moves = posed(motion);
    const stage = trophyStage(skin, record, ranking, act, tint);
    const at = stage && staged(stage.drawing, stage.scene);
    const room = stage?.room ?? 0;
    const wide = size * (1 + 2 * room);
    const times: number[] = [];
    const start = performance.now();
    const next = () => {
      const now = performance.now();
      const part = (now - start) / motion.ms;
      if (part >= 1) {
        stop();
        onTimed?.(times);
        return;
      }
      if (moves) pose.set({ ...moves.at(part), around: moves.origin });
      if (at) {
        const svg = svgOf(at(part), room);
        scene.set(
          createPicture((canvas) => {
            canvas.translate((whole - wide) / 2, (whole - wide) / 2);
            paintSvg(canvas, svg, wide);
          }),
        );
      }
      times.push(performance.now() - now);
      frame.set(requestAnimationFrame(next));
    };
    frame.set(requestAnimationFrame(next));
  }, [skin, record, ranking, tint, size, whole, isStill, scene, pose, frame, shining, stop, onTimed]);

  // One tries another on: it shows what it can do.
  const before = useRef(image);
  useEffect(() => {
    if (before.current === image) return;
    before.current = image;
    if (isOnShow) play();
  }, [image, isOnShow, play]);

  const gesture = useMemo(() => {
    const limit = (by: number) => {
      "worklet";
      return Math.max(-MOST, Math.min(MOST, by / POINTS));
    };
    const hold = Gesture.Pan()
      .onUpdate(({ translationX, translationY }) => {
        lean.set({ x: limit(-translationY), y: limit(translationX) });
      })
      .onFinalize(() => {
        lean.set(withSpring({ x: 0, y: 0 }, LET_GO));
      });
    const touch = Gesture.Tap().onEnd(() => {
      scheduleOnRN(feel.touch);
      scheduleOnRN(play);
    });
    return isOnShow ? touch : Gesture.Race(hold, touch);
  }, [lean, play, isOnShow]);

  const transform = useDerivedValue(() => [{ perspective: 3 * size }, { rotateX: lean.value.x * RADIAN }, { rotateY: lean.value.y * RADIAN }]);
  // The light stays where it is: on what leans, it slides the other way.
  const light = useDerivedValue(() => [{ translateX: -to.value.y * size * 0.022 }, { translateY: to.value.x * size * 0.022 }]);
  const brightness = useDerivedValue(() => Math.min(1, Math.hypot(to.value.x, to.value.y) / 25));
  const still = useDerivedValue(() => (scene.value ? 0 : 1));
  const moving = useDerivedValue(() => scene.value ?? createPicture(() => undefined));
  const moved = useDerivedValue(() => {
    const { x, y, rotate, scaleX, scaleY, flip, around } = pose.value;
    const [left, top] = [corner + around[0] * size, corner + around[1] * size];
    return [
      { translateX: x * size + left }, { translateY: y * size + top }, { rotate: rotate * RADIAN }, { scaleX }, { scaleY }, { perspective: 3 * size }, { rotateY: flip * RADIAN },
      { translateX: -left }, { translateY: -top },
    ];
  });
  const seen = useDerivedValue(() => pose.value.opacity);
  const lit = useDerivedValue(() => {
    const { light } = pose.value;
    return [light, 0, 0, 0, 0, 0, light, 0, 0, 0, 0, 0, light, 0, 0, 0, 0, 0, 1, 0];
  });
  const middle = vec(whole / 2, whole / 2);

  return (
    <>
      {isSeen && <Tilted tilt={tilt} />}
      <GestureDetector gesture={gesture}>
        <Canvas style={{ width: whole, height: whole, margin: -corner }} accessible accessibilityRole="image" accessibilityLabel={titleOfWorn(skin)}>
          <Group origin={middle} transform={transform}>
            <Group layer>
              <Group transform={moved} opacity={seen} layer={<Paint><ColorMatrix matrix={lit} /></Paint>}>
                <Group opacity={still}>
                  <Image image={image} x={corner} y={corner} width={size} height={size} />
                </Group>
                <Picture picture={moving} />
              </Group>
              {/* Only on the record itself, whatever its shape. */}
              <Group blendMode="srcATop" opacity={brightness}>
                <Rect x={-whole} y={-whole} width={3 * whole} height={3 * whole} transform={light}>
                  <LinearGradient
                    start={vec(corner, corner)}
                    end={vec(corner + size, corner + size)}
                    colors={["rgba(0,0,0,0.35)", "rgba(255,255,255,0)", "rgba(255,255,255,0.55)", "rgba(255,255,255,0)", "rgba(0,0,0,0.35)"]}
                    positions={[0, 0.35, 0.5, 0.65, 1]}
                  />
                </Rect>
              </Group>
              {record === "diamond" && <Brilliance skin={skin} size={size} corner={corner} to={to} shining={shining} />}
            </Group>
            {record === "diamond" && isSeen && <Sparks size={size} corner={corner} shining={shining} />}
          </Group>
        </Canvas>
      </GestureDetector>
    </>
  );
}

/** Reads how the phone is held for as long as it is there. */
function Tilted({ tilt }: { tilt: SharedValue<{ x: number; y: number }> }) {
  const now = useTilt();
  useAnimatedReaction(
    () => now.value,
    (at) => tilt.set(at),
  );
  return null;
}
