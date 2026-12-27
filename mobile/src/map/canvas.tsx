import type { Frame } from "@choosy/shared/taste-map";
import type { Camera } from "@choosy/shared/taste-map-camera";
import { dotsShown, type Square } from "@choosy/shared/taste-squares";
import { cellOf, EDGE, GRID, toCell } from "@choosy/shared/taste-terrain";
import { Canvas, Group, ImageShader, Path, Points, Rect, Shader, Skia, vec, type SkPoint } from "@shopify/react-native-skia";
import { memo, useMemo } from "react";
import { StyleSheet } from "react-native";
import { useDerivedValue, type SharedValue } from "react-native-reanimated";
import { colors } from "@/design/theme";
import type { Ground } from "@/map/ground";

/** From far away, nobody can be told apart: a cloud with a sharp edge, under a dust that is as thick as the crowd. The unit is a cell of the ground. */
const CLOUD = Skia.RuntimeEffect.Make(`
uniform shader height;
uniform shader plain;
uniform shader bright;
uniform float dust;

float chance(float2 p) { return fract(sin(dot(p, float2(12.9898, 78.233))) * 43758.5453); }
float ease(float v) { float way = clamp(v, 0.0, 1.0); return way * way * (3.0 - 2.0 * way); }

half4 main(float2 at) {
  float2 cell = at + 0.5;
  float high = height.eval(cell).r;
  float3 low = plain.eval(cell).rgb;
  float3 lit = bright.eval(cell).rgb;
  float3 colour = mix(low, lit, 0.75 * ease(1.1 * high - 0.15));
  // A little noise hides the steps between the few dark shades that a screen has.
  float shown = 0.16 + 0.68 * pow(high, 0.9) + (chance(at * 7.0) - 0.5) / 128.0;
  float2 grain = floor(cell * 5.0);
  if (chance(grain) < 0.6 * pow(high, 0.85)) {
    float strength = dust * (0.1 + 0.5 * chance(grain + 40.0));
    colour = mix(colour * shown, lit, strength);
    shown = shown + (1.0 - shown) * strength;
    return half4(half3(colour), half(shown));
  }
  return half4(half3(colour * shown), half(shown));
}`)!;

/** The cloud gives way to the relief between these two zooms. */
const [FAR, NEAR] = [1.15, 2.6];
const SHADES = 4;

interface MapCanvasProps {
  ground: Ground;
  framed: Frame;
  width: number;
  height: number;
  squares: Square[];
  camera: SharedValue<Camera>;
}

/** Everyone. Everything slow is done once, in `ground.ts`: the graphics card only follows the view. */
export const MapCanvas = memo(function MapCanvas({ ground, framed: { place, scale }, width, height, squares, camera }: MapCanvasProps) {
  const cell = (scale * 2 * EDGE) / GRID;
  const middle = place({ x: 0, y: 0 });
  const corner = { left: middle.left * width - toCell(0) * cell, top: middle.top * height + toCell(0) * cell };
  const whole = useDerivedValue(() => [{ translateX: camera.value.x }, { translateY: camera.value.y }, { scale: camera.value.zoom }]);
  const relief = useDerivedValue(() => {
    const way = Math.min(1, Math.max(0, (camera.value.zoom - FAR) / (NEAR - FAR)));
    return way * way * (3 - 2 * way);
  });
  const far = useDerivedValue(() => 1 - relief.value);
  // Grains that stand for nobody give way to the dots, which are people.
  const dust = useDerivedValue(() => ({ dust: 1 - dotsShown(camera.value.zoom) }));
  const line = useDerivedValue(() => 1.25 / (cell * camera.value.zoom));
  const cloud = <Tiles image={ground.plain} />;
  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <Group transform={whole}>
        {/* The ground has its first line at the top, the map its highest y: one of them is turned over. */}
        <Group transform={[{ translateX: corner.left }, { translateY: corner.top }, { scaleX: cell }, { scaleY: -cell }]}>
          <Group opacity={far} clip={ground.lines[0]}>
            <Rect x={-0.5} y={-0.5} width={GRID} height={GRID}>
              <Shader source={CLOUD} uniforms={dust}>
                <Tiles image={ground.height} isWhole />
                <Tiles image={ground.plain} isWhole />
                <Tiles image={ground.bright} isWhole />
              </Shader>
            </Rect>
          </Group>
          <Group opacity={relief}>
            {ground.lines.map((path, i) => (
              <Path key={i} path={path} opacity={0.1}>
                {cloud}
              </Path>
            ))}
          </Group>
          {ground.lines.map((path, i) => (
            <Line key={i} path={path} rank={i} width={line} relief={relief}>
              {cloud}
            </Line>
          ))}
        </Group>
        {squares.map((square) => (
          <Dots key={keyOf(square)} square={square} ground={ground} place={place} width={width} height={height} scale={scale} camera={camera} />
        ))}
      </Group>
    </Canvas>
  );
});

const keyOf = ({ level, people }: Square) => `${level} ${people.length} ${people[0]?.x} ${people[0]?.y}`;

/** An image that has one point for each cell, spread smoothly. `isWhole`: it starts at 0 rather than at the middle of a cell. */
const Tiles = ({ image, isWhole = false }: { image: Ground["plain"]; isWhole?: boolean }) => (
  <ImageShader image={image} fit="none" rect={{ x: 0, y: 0, width: GRID, height: GRID }} tx="clamp" ty="clamp" sampling={{ B: 1 / 3, C: 1 / 3 }} transform={isWhole ? [] : [{ translate: [-0.5, -0.5] }]} />
);

function Line({ path, rank, width, relief, children }: { path: Ground["lines"][number]; rank: number; width: SharedValue<number>; relief: SharedValue<number>; children: React.ReactNode }) {
  // From far away, the edge of the crowd is what counts.
  const fromFar = rank === 0 ? 0.9 : 0.4;
  const opacity = useDerivedValue(() => fromFar + (0.3 + 0.1 * rank - fromFar) * relief.value);
  return (
    <Path path={path} style="stroke" strokeWidth={width} opacity={opacity}>
      {children}
    </Path>
  );
}

/** How large a dot is on the screen. */
export function dotRadius(scale: number, zoom: number): number {
  "worklet";
  return Math.min(2.2, Math.max(1.5, scale / 210)) * zoom ** 0.5;
}

interface DotsProps extends Pick<MapCanvasProps, "ground" | "width" | "height" | "camera"> {
  square: Square;
  place: Frame["place"];
  scale: number;
}

/** Those of a square: beads lit from above, in the colour of their region, the brightest where people are many. */
function Dots({ square: { level, people }, ground: { terrain, inks }, place, width, height, scale, camera }: DotsProps) {
  const groups = useMemo(() => {
    const found = new Map<string, { ink: string; shade: number; at: SkPoint[] }>();
    for (const spot of people) {
      const cell = cellOf(spot);
      const region = terrain.region[cell]!;
      const shade = Math.min(SHADES - 1, Math.floor(Math.sqrt(terrain.height[cell]!) * SHADES));
      const key = `${region} ${shade}`;
      const group = found.get(key) ?? { ink: inks[region] ?? inks[0]!, shade, at: [] };
      found.set(key, group);
      const { left, top } = place(spot);
      group.at.push(vec(left * width, top * height));
    }
    // The brightest on top.
    return [...found.values()].sort((a, b) => a.shade - b.shade);
  }, [people, terrain, inks, place, width, height]);
  const opacity = useDerivedValue(() => dotsShown(camera.value.zoom, level));
  const radius = useDerivedValue(() => dotRadius(scale, camera.value.zoom) / camera.value.zoom);
  const halo = useDerivedValue(() => 3.6 * radius.value);
  const body = useDerivedValue(() => 2 * radius.value);
  const light = useDerivedValue(() => 1.05 * radius.value);
  const lit = useDerivedValue(() => [{ translateX: -0.22 * radius.value }, { translateY: -0.28 * radius.value }]);
  return (
    <Group opacity={opacity}>
      {groups.map(({ ink, shade, at }) => {
        const bright = shade / (SHADES - 1);
        return (
          <Group key={`${ink} ${shade}`}>
            <Points points={at} mode="points" style="stroke" strokeCap="round" strokeWidth={halo} color={ink} opacity={0.14 + 0.12 * bright} />
            <Points points={at} mode="points" style="stroke" strokeCap="round" strokeWidth={body} color={mixed(ink, 0.24 + 0.24 * bright)} />
            <Group transform={lit}>
              <Points points={at} mode="points" style="stroke" strokeCap="round" strokeWidth={light} color={mixed(ink, 0.62 + 0.3 * bright)} />
            </Group>
          </Group>
        );
      })}
    </Group>
  );
}

const LIGHT = [Number.parseInt(colors.text.slice(1, 3), 16), Number.parseInt(colors.text.slice(3, 5), 16), Number.parseInt(colors.text.slice(5, 7), 16)];

/** An ink with this much light in it. */
function mixed(ink: string, much: number): string {
  const parts = ink.match(/\d+/g)!.map(Number);
  return `rgb(${parts.map((value, i) => Math.round(value + (LIGHT[i]! - value) * much)).join(", ")})`;
}
