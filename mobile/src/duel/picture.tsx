import { Canvas, Circle, ColorMatrix, Fill, Group, Image, LinearGradient, Paint, RadialGradient, Rect, rect, rrect, Skia, vec, type SkImage } from "@shopify/react-native-skia";
import { StyleSheet } from "react-native";
import { useDerivedValue, type SharedValue } from "react-native-reanimated";
import { colors } from "@/design/theme";

/** How the picture is at a moment. Everything a card does goes through these. */
export interface CardLook {
  /** Where the seam is, in % of the width. */
  seam: SharedValue<number>;
  /** How far each half has slid along the seam, in points. */
  slip: SharedValue<number>;
  /** By side: the light on it (1 as it is), its colours (1 as they are) and how close it is. */
  light: [SharedValue<number>, SharedValue<number>];
  colour: [SharedValue<number>, SharedValue<number>];
  zoom: [SharedValue<number>, SharedValue<number>];
  /** The rings of light of "much better": how far they are, from 0 to 1, and where they start. */
  ring: SharedValue<number>;
  spot: SharedValue<{ x: number; y: number }>;
}

/** How much the seam leans, on each side of its middle, in % of the width, and half of what separates the two pictures, in points. */
const LEAN = 16;
const GAP = 2;
const OUT = 14;
/** From where a card that melts goes, from its top. */
const MELTS = [0.62, 1];
/** The top of one that melts, from one edge of the screen to the other: a sheet that comes up. */
export const TOP_CORNER = 38;
/** A card has the same shape whatever its size. */
export const cornerOf = (size: number) => size * 0.085;

interface PictureProps {
  size: number;
  height: number;
  /** How round its corners are. */
  corner: number;
  /** What is under the low title, in points: its shadow goes up with it. The card then melts into what is behind it, and only its top has corners. */
  foot: number;
  covers: [SkImage | null, SkImage | null];
  /** One card out of two leans the other way. */
  isFlipped: boolean;
  look: CardLook;
}

/** One picture made of two, cut by a seam that leans. */
export function CardPicture({ size, height, corner, foot, covers, isFlipped, look }: PictureProps) {
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Group clip={rrect(rect(0, 0, size, foot > 0 ? height + corner : height), corner, corner)} layer={foot > 0 ? <Paint /> : undefined}>
        <Fill color={colors.page} />
        <Half side={0} size={size} height={height} foot={foot} cover={covers[0]} isFlipped={isFlipped} look={look} />
        <Half side={1} size={size} height={height} foot={foot} cover={covers[1]} isFlipped={isFlipped} look={look} />
        <Rings size={size} height={height} look={look} />
        {foot > 0 && (
          <Rect x={0} y={0} width={size} height={height} blendMode="dstIn">
            <LinearGradient start={vec(0, 0)} end={vec(0, height)} colors={["black", "transparent"]} positions={MELTS} />
          </Rect>
        )}
      </Group>
    </Canvas>
  );
}

function Half({ side, size, height, foot, cover, isFlipped, look }: { side: 0 | 1; size: number; height: number; foot: number; cover: SkImage | null; isFlipped: boolean; look: CardLook }) {
  const lean = ((isFlipped ? -LEAN : LEAN) * size) / 100;
  const { seam, slip } = look;
  const light = look.light[side];
  const colour = look.colour[side];
  const zoom = look.zoom[side];
  const shape = useDerivedValue(() => {
    const at = (seam.value * size) / 100 + (side ? GAP : -GAP);
    const edge = side ? 1.5 * size : -0.5 * size;
    const path = Skia.PathBuilder.Make();
    path.moveTo(at + lean, -1);
    path.lineTo(edge, -1);
    path.lineTo(edge, height + 1);
    path.lineTo(at - lean, height + 1);
    path.close();
    return path.build();
  });
  const matrix = useDerivedValue(() => {
    const [l, s] = [light.value, colour.value];
    const [r, g, b] = [0.213 * (1 - s), 0.715 * (1 - s), 0.072 * (1 - s)];
    return [l * (r + s), l * g, l * b, 0, 0, l * r, l * (g + s), l * b, 0, 0, l * r, l * g, l * (b + s), 0, 0, 0, 0, 0, 1, 0];
  });
  const place = useDerivedValue(() => [{ translateY: slip.value * (side ? 1 : -1) }, { scale: zoom.value }]);
  // The title is in the corner that the seam leaves free.
  const corner = vec(side ? size : 0, (side === 0) === isFlipped ? height - foot : 0);
  // Until it comes, what is behind the card shows on each side of the seam.
  if (!cover && foot > 0) return <Group clip={shape}><Fill blendMode="clear" /></Group>;
  return (
    <Group clip={shape} layer={<Paint><ColorMatrix matrix={matrix} /></Paint>}>
      <Fill color={colors.raised} />
      <Group transform={place} origin={vec(size / 2, height / 2)}>
        {cover && <Image image={cover} x={0} y={-OUT} width={size} height={height + 2 * OUT} fit="cover" />}
      </Group>
      <Group transform={[{ scaleY: 0.62 }]} origin={corner}>
        <Circle c={corner} r={size}>
          <RadialGradient c={corner} r={size} colors={["rgba(10, 8, 14, 0.84)", "rgba(10, 8, 14, 0.5)", "rgba(10, 8, 14, 0)"]} positions={[0, 0.45, 1]} />
        </Circle>
      </Group>
    </Group>
  );
}

/** Each ring of the wave: how far from the middle, for a wave of 1, and how bright. The brightest are those in the middle of it. */
const RINGS = Array.from({ length: 13 }, (_, i) => ({ far: 0.36 + 0.028 * i, light: Math.sin(((i + 1) / 14) * Math.PI) }));

/** The cover rings like a record that is struck, from where the finger is. */
function Rings({ size, height, look: { ring, spot } }: { size: number; height: number; look: CardLook }) {
  const reach = 2 * size;
  const wave = useDerivedValue(() => [{ translateX: spot.value.x * size }, { translateY: spot.value.y * height }, { scale: 0.02 + 1.13 * out(ring.value) }]);
  const fades = useDerivedValue(() => (ring.value <= 0 || ring.value >= 1 ? 0 : ring.value < 0.6 ? 1 - ring.value / 6 : 0.9 * (1 - (ring.value - 0.6) / 0.4)));
  // The first one goes faster.
  const first = useDerivedValue(() => [{ translateX: spot.value.x * size }, { translateY: spot.value.y * height }, { scale: 0.02 + 1.13 * out(Math.min(1, ring.value / 0.75)) }]);
  const firstFades = useDerivedValue(() => 0.75 * Math.max(0, ring.value <= 0 ? 0 : 1 - ring.value / 0.75));
  return (
    <>
      <Group transform={wave} opacity={fades} blendMode="overlay" layer={<Paint blendMode="overlay" />}>
        {RINGS.map(({ far, light }) => (
          <Circle key={far} cx={0} cy={0} r={far * reach} style="stroke" strokeWidth={6} color="white" opacity={light} />
        ))}
      </Group>
      <Group transform={first} opacity={firstFades}>
        <Circle cx={0} cy={0} r={0.96 * reach} style="stroke" strokeWidth={26} color="white" />
      </Group>
    </>
  );
}

/** Quick at first, then slow. */
function out(part: number) {
  "worklet";
  return 1 - (1 - part) ** 2.4;
}
