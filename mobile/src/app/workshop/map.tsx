import { frame, type Spot } from "@choosy/shared/taste-map";
import { cellOf, EDGE, GRID, outline, terrain, toCell, type Loop } from "@choosy/shared/taste-terrain";
import { AlphaType, Canvas, ColorType, FilterMode, Group, Image, MipmapMode, Path, Points, Skia, vec, type SkPoint } from "@shopify/react-native-skia";
import { useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useDerivedValue, useSharedValue, withDecay } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { Over } from "@/pages/over";

const PEOPLE = 1500;
const CLOSEST = 8;
const LEVELS = [0.03, 0.1, 0.22, 0.38, 0.57, 0.78];
const WHEEL = ["#8468cd", "#af50a4", "#c7436d", "#c96736", "#bf8f34", "#599853", "#1ba8b5", "#417acc"];

/** Made-up people in a few crowds, always the same ones. */
function crowd(): Spot[] {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bell = () => (random() + random() + random() - 1.5) / 1.5;
  const middles = Array.from({ length: 7 }, () => ({ x: 1.4 * random() - 0.7, y: 1.4 * random() - 0.7, wide: 0.15 + 0.2 * random() }));
  return Array.from({ length: PEOPLE }, () => {
    const { x, y, wide } = middles[Math.floor(random() * middles.length)]!;
    return { x: Math.max(-1, Math.min(1, x + wide * bell())), y: Math.max(-1, Math.min(1, y + wide * bell())) };
  });
}

function pathOf(loops: Loop[]) {
  const path = Skia.PathBuilder.Make();
  for (const loop of loops) {
    const middle = (i: number) => {
      const [a, b] = [loop[i % loop.length]!, loop[(i + 1) % loop.length]!];
      return [(a.x + b.x) / 2, (a.y + b.y) / 2] as const;
    };
    path.moveTo(...middle(0));
    for (let i = 1; i <= loop.length; i++) path.quadTo(loop[i % loop.length]!.x, loop[i % loop.length]!.y, ...middle(i));
    path.close();
  }
  return path.build();
}

function prepare() {
  const start = performance.now();
  const people = crowd();
  const count = new Map<number, number>();
  for (const spot of people) count.set(cellOf(spot), (count.get(cellOf(spot)) ?? 0) + 1);
  const { height, region, colours } = terrain([...count].flat());
  const grounded = performance.now() - start;
  const lines = LEVELS.map((level) => pathOf(outline(height, level)));
  const inks = colours.map((c) => WHEEL[Math.floor((c * WHEEL.length) / colours.length)]!);
  const bytes = new Uint8Array(4 * GRID * GRID);
  const rgb = inks.map((ink) => [1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16)));
  height.forEach((high, i) => {
    const ink = rgb[region[i]!];
    if (!ink) return;
    const alpha = 0.5 * high ** 0.75;
    for (let k = 0; k < 3; k++) bytes[4 * i + k] = ink[k]! * alpha;
    bytes[4 * i + 3] = 255 * alpha;
  });
  const ground = Skia.Image.MakeImage({ width: GRID, height: GRID, alphaType: AlphaType.Premul, colorType: ColorType.RGBA_8888 }, Skia.Data.fromBytes(bytes), 4 * GRID);
  const dots: SkPoint[][] = inks.map(() => []);
  for (const spot of people) dots[region[cellOf(spot)]!]?.push(vec(toCell(spot.x), toCell(spot.y)));
  return { people, lines, ground, inks, dots, said: `${PEOPLE} people. Ground ${Math.round(grounded)} ms, all ${Math.round(performance.now() - start)} ms.` };
}

export default function Map1500() {
  /** Nothing scrolls here: the buttons stay as they are. */
  const still = useSharedValue(0);
  const { width, height } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const { people, lines, ground, inks, dots, said } = useState(prepare)[0];
  const { place, scale } = useMemo(() => frame(people, width, height, 30), [people, width, height]);
  // From the cells of the ground to the screen.
  const cell = (scale * 2 * EDGE) / GRID;
  const middle = place({ x: 0, y: 0 });
  const [left, top] = [middle.left * width - toCell(0) * cell, middle.top * height + toCell(0) * cell];

  const zoom = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const gesture = useMemo(() => {
    const within = (value: number, size: number, by: number) => {
      "worklet";
      return Math.max(size * (1 - by), Math.min(0, value));
    };
    const drag = Gesture.Pan()
      .averageTouches(true)
      .onChange(({ changeX, changeY }) => {
        x.set(within(x.value + changeX, width, zoom.value));
        y.set(within(y.value + changeY, height, zoom.value));
      })
      .onEnd(({ velocityX, velocityY }) => {
        x.set(withDecay({ velocity: velocityX, clamp: [width * (1 - zoom.value), 0] }));
        y.set(withDecay({ velocity: velocityY, clamp: [height * (1 - zoom.value), 0] }));
      });
    const pinch = Gesture.Pinch().onChange(({ scaleChange, focalX, focalY }) => {
      const next = Math.max(1, Math.min(CLOSEST, zoom.value * scaleChange));
      const kept = next / zoom.value;
      zoom.set(next);
      x.set(within(focalX - (focalX - x.value) * kept, width, next));
      y.set(within(focalY - (focalY - y.value) * kept, height, next));
    });
    return Gesture.Simultaneous(drag, pinch);
  }, [width, height, zoom, x, y]);

  const camera = useDerivedValue(() => [{ translateX: x.value }, { translateY: y.value }, { scale: zoom.value }]);
  const lineWidth = useDerivedValue(() => 1.25 / (cell * zoom.value));
  const dot = useDerivedValue(() => (3.4 * Math.sqrt(zoom.value)) / (cell * zoom.value));
  const halo = useDerivedValue(() => dot.value * 2.6);

  return (
    <Over scrolled={still}>
      <GestureDetector gesture={gesture}>
        <Canvas style={styles.map}>
          <Group transform={camera}>
            {/* The ground has its first line at the top, the map its highest place: one of them is turned over. */}
            <Group transform={[{ translateX: left }, { translateY: top }, { scaleX: cell }, { scaleY: -cell }]}>
              <Image image={ground} x={-0.5} y={-0.5} width={GRID} height={GRID} fit="fill" sampling={{ filter: FilterMode.Linear, mipmap: MipmapMode.None }} />
              {lines.map((line, i) => (
                <Path key={i} path={line} style="stroke" strokeWidth={lineWidth} color={colors.lilac} opacity={0.3 + 0.1 * i} />
              ))}
              {dots.map((points, i) => (
                <Group key={i} color={inks[i]}>
                  <Points points={points} mode="points" style="stroke" strokeCap="round" strokeWidth={halo} opacity={0.25} />
                  <Points points={points} mode="points" style="stroke" strokeCap="round" strokeWidth={dot} color="#e6dcf5" />
                </Group>
              ))}
            </Group>
          </Group>
        </Canvas>
      </GestureDetector>
      <Words kind="small" quiet style={[styles.said, { bottom: bottom + 10 }]}>
        {said}
      </Words>
    </Over>
  );
}

const styles = StyleSheet.create({ map: { flex: 1 }, said: { position: "absolute", alignSelf: "center" } });
