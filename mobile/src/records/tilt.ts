import { SensorType, useAnimatedSensor, useDerivedValue, useSharedValue } from "react-native-reanimated";

const DEGREES = 180 / Math.PI;
const MOST = 30;
/** How fast the way one holds the phone becomes the new rest, at each reading. */
const FORGETS = 0.012;

const near = (angle: number) => {
  "worklet";
  return angle > 180 ? angle - 360 : angle < -180 ? angle + 360 : angle;
};

/** Less than this, in degrees, is only the hand: what is drawn stays as it is. */
const UNSEEN = 0.15;

/** How far the phone is tilted, in degrees, from the way it has been held lately. Always 0 on a device that cannot tell. */
export function useTilt() {
  const { sensor } = useAnimatedSensor(SensorType.ROTATION, { interval: 33 });
  const rest = useSharedValue<{ x: number; y: number } | null>(null);
  const last = useSharedValue({ x: 0, y: 0 });
  return useDerivedValue(() => {
    const { pitch, roll } = sensor.value;
    const [x, y] = [pitch * DEGREES, roll * DEGREES];
    // What is written here is not read as something that changes: it would call this again.
    const from = rest.get() ?? { x, y };
    const by = { x: near(x - from.x), y: near(y - from.y) };
    rest.set({ x: from.x + by.x * FORGETS, y: from.y + by.y * FORGETS });
    const within = (angle: number) => Math.max(-MOST, Math.min(MOST, angle));
    const now = { x: within(-by.x), y: within(by.y) };
    const was = last.get();
    if (Math.abs(now.x - was.x) < UNSEEN && Math.abs(now.y - was.y) < UNSEEN) return was;
    last.set(now);
    return now;
  });
}
