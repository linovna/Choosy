import { facetsOf, svgOf, type SkinName } from "@choosy/shared/trophies/skins";
import { Group, Image, LinearGradient, Path, Rect, Skia, vec, type SkImage } from "@shopify/react-native-skia";
import { useEffect, useMemo } from "react";
import { PixelRatio } from "react-native";
import { interpolate, useDerivedValue, useReducedMotion, useSharedValue, type SharedValue } from "react-native-reanimated";
import { onClock } from "@/design/clock";
import { paintSvg } from "@/records/picture";

/** How long a diamond shines when it is touched, in ms. */
export const SHINES = 1900;

interface InPlace {
  size: number;
  /** Where the record starts in its canvas. */
  corner: number;
  /** From 0 to 1 while it shines, 0 otherwise. */
  shining: SharedValue<number>;
}

/** What only a diamond does: its facets catch the light one after the other as it leans, and a light split as by a prism crosses it when it is touched. */
export function Brilliance({ skin, size, corner, to, shining }: InPlace & { skin: SkinName; to: SharedValue<{ x: number; y: number }> }) {
  const facets = useMemo(() => facetImages(skin, size), [skin, size]);
  const band = useDerivedValue(() => {
    // Twice, one after the other.
    const pass = (Math.min(shining.value, 0.8) / 0.4) % 1;
    return [{ translateX: interpolate(pass, [0, 1], [-1.6, 1.6]) * size }];
  });
  const isLit = useDerivedValue(() => (shining.value > 0 && shining.value < 0.8 ? 1 : 0));
  return (
    <>
      {facets.map((image, i) => (
        <Facets key={i} image={image} at={i} size={size} corner={corner} to={to} shining={shining} />
      ))}
      <Group blendMode="srcATop" opacity={isLit}>
        <Rect x={corner - 2 * size} y={corner} width={5 * size} height={size} transform={band}>
          <LinearGradient
            start={vec(corner, corner)}
            end={vec(corner + size, corner + size * 0.36)}
            colors={["rgba(79,201,245,0)", "rgba(79,201,245,0.7)", "#ffffff", "#ffffff", "rgba(255,184,236,0.8)", "rgba(199,139,255,0.6)", "rgba(199,139,255,0)"]}
            positions={[0.32, 0.4, 0.48, 0.52, 0.6, 0.66, 0.74]}
          />
        </Rect>
      </Group>
    </>
  );
}

function Facets({ image, at, size, corner, to, shining }: InPlace & { image: SkImage; at: number; to: SharedValue<{ x: number; y: number }> }) {
  // Each group has its own angles, narrow, as the faces of a cut stone.
  const opacity = useDerivedValue(() => {
    const { x, y } = to.value;
    const caught = Math.max(0, Math.sin(x * 0.21 + y * 0.29 + at * 1.6)) ** 6;
    const leans = Math.min(1, Math.hypot(x, y) / 6);
    const flashes = shining.value > 0 ? Math.max(0, Math.sin((shining.value * 4 - at * 0.22) * Math.PI)) * (1 - shining.value) : 0;
    return Math.min(0.95, Math.max(caught * leans, flashes));
  });
  return <Image image={image} x={corner} y={corner} width={size} height={size} opacity={opacity} blendMode="srcATop" />;
}

const kept = new Map<string, SkImage[]>();
function facetImages(skin: SkinName, size: number): SkImage[] {
  const pixels = Math.ceil(size * PixelRatio.get());
  const key = `${skin} ${pixels}`;
  let images = kept.get(key);
  if (!images) {
    images = facetsOf(skin).flatMap((drawing) => {
      const surface = Skia.Surface.MakeOffscreen(pixels, pixels);
      if (!surface) return [];
      paintSvg(surface.getCanvas(), svgOf(drawing), pixels);
      surface.flush();
      const image = surface.makeImageSnapshot().makeNonTextureImage();
      return image ? [image] : [];
    });
    kept.set(key, images);
  }
  return images;
}

/** Around a diamond: where each spark is and how large, as parts of its width. The same as on the site. */
const SPARKS = [
  { x: 0.82, y: 0.14, wide: 0.34, colour: "#ffffff" },
  { x: 0.1, y: 0.3, wide: 0.24, colour: "#b4f0ff" },
  { x: 0.62, y: 0.92, wide: 0.26, colour: "#ffffff" },
  { x: 0.97, y: 0.58, wide: 0.2, colour: "#c78bff" },
  { x: 0.24, y: 0.84, wide: 0.18, colour: "#ffd3f3" },
  { x: 0.38, y: 0.04, wide: 0.16, colour: "#c78bff" },
  { x: 0.48, y: 0.44, wide: 0.22, colour: "#ffffff" },
  { x: 0.02, y: 0.62, wide: 0.14, colour: "#ffd3f3" },
];
const STAR = Skia.Path.MakeFromSVGString("M0-1Q0 0 1 0Q0 0 0 1Q0 0-1 0Q0 0 0-1Z")!;
/** One comes now and then, in s: each has its moment in this time. */
const ROUND = 12;
const LASTS = 1;
const APART = 1.35;

/** The sparks of a diamond: one now and then on its own, all of them when it is touched. */
export function Sparks({ size, corner, shining }: InPlace) {
  const isStill = useReducedMotion();
  const time = useSharedValue(0);
  useEffect(() => {
    if (isStill) return;
    const end = onClock((ms) => {
      const now = (ms / 1000) % ROUND;
      const isBetween = (now - 1) % APART > LASTS || now < 1 || now > 1 + SPARKS.length * APART;
      // Between two sparks, nothing changes: nothing is drawn again.
      time.set(isBetween ? 0 : now);
    });
    return () => {
      end();
      time.set(0);
    };
  }, [time, isStill]);
  return SPARKS.map((_, i) => <Spark key={i} at={i} size={size} corner={corner} shining={shining} time={time} />);
}

function Spark({ at, size, corner, shining, time }: InPlace & { at: number; time: SharedValue<number> }) {
  const { x, y, wide, colour } = SPARKS[at]!;
  const transform = useDerivedValue(() => {
    const alone = (time.value - 1 - at * APART) / LASTS;
    // Each one leaves the heart of the diamond for its place.
    const thrown = shining.value * (SHINES / 800) - at * 0.11 - 0.3;
    const isThrown = shining.value > 0;
    const part = isThrown ? thrown : alone;
    const scale = part <= 0 || part >= 1 ? 0 : Math.sin(part * Math.PI) * (isThrown ? 1.2 : 0.8);
    const left = isThrown ? Math.max(0, 1 - part / 0.55) * 0.6 : 0;
    return [
      { translateX: corner + (x + (0.5 - x) * left) * size }, { translateY: corner + (y + (0.5 - y) * left) * size },
      { rotate: (part - 0.5) * 1.2 }, { scale: Math.max(0.0001, (scale * wide * size) / 2) },
    ];
  });
  return <Path path={STAR} color={colour} transform={transform} />;
}
