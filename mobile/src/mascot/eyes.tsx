import { INK, PURPLE } from "@choosy/shared/trophies/draw";
import { EYE_SKINS } from "@choosy/shared/eyes/index";
import { R } from "@choosy/shared/eyes/draw";
import { eyesOf, type EyesName } from "@choosy/shared/eyes/names";
import { t } from "@choosy/shared/i18n";
import { CALM, LIVELY, Mascot, SHINE, STAR, type EyeParts, type Gaze, type Mood } from "@choosy/shared/mascot";
import { Canvas, ClipOp, createPicture, Group, Picture, type SkCanvas, type SkPicture } from "@shopify/react-native-skia";
import { useIsFocused } from "expo-router";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import { useDerivedValue, useReducedMotion, useSharedValue, type SharedValue } from "react-native-reanimated";
import { colors } from "@/design/theme";
import { Part, pathOf, read } from "@/mascot/drawing";

/** What a screen holds to direct the eyes: a mood, a direction kept until `null`, what a touch does. */
export interface EyesHandle {
  play: (mood: Mood) => void;
  /** `now` cuts the mood in progress. */
  hold: (gaze: Gaze | null, now?: boolean) => void;
  /** Down and shut, not to look. */
  shut: (closed: boolean) => void;
  poke: () => void;
}

/** What moves them from the thread that draws, such as a finger: the shares of an eye that are shut, and how much they stretch. */
export interface Lids {
  top: number;
  bottom: number;
  across: number;
  high: number;
}

interface EyesProps {
  /** Height, in points: they are nearly twice as wide. */
  height: number;
  /** A skin by its name; the classic eyes without one. */
  skin?: string | null;
  /** "still" never moves, "asked" only plays what it is asked, "calm" blinks and glances, "lively" plays every mood now and then. */
  life?: "still" | "asked" | "calm" | "lively";
  /** Not touched: they are inside something that answers, or only beside words. */
  isOnlySeen?: boolean;
  /** Out of sight for now, such as further down the page: they cost nothing. */
  isAway?: boolean;
  /** What a touch does, instead of a jump. */
  onTouch?: () => void;
  /** Over what they do by themselves. */
  lids?: SharedValue<Lids>;
  style?: StyleProp<ViewStyle>;
  ref?: Ref<EyesHandle>;
}

/** What the eyes take in the units of their drawing, as on the site, and what is kept around for their jumps and their stars. */
const VIEW = { width: 180, height: 96, middle: 48 };
const AROUND = { x: 34, top: 36, bottom: 10 };
const GAP = 4.4;
const LEFT = -(R + GAP / 2);

/** The classic eyes, in the parts that the engine moves. */
const CLASSIC =
  `<circle r="${R}" fill="${PURPLE}"/><g data-k="reflection"><path data-k="shade" fill="#8a24e6"/><path data-k="deep" fill="#7415cc"/></g>` +
  `<circle data-k="pupil" fill="${INK}"/><circle data-k="glint" fill="${colors.text}"/><circle data-k="spark" fill="${colors.text}"/>` +
  `<g transform="scale(${R})"><path d="${SHINE.stroke}" fill="none" stroke="${colors.text}" stroke-width="${SHINE.width}" stroke-linecap="round"/><circle cx="${SHINE.dot.cx}" cy="${SHINE.dot.cy}" r="${SHINE.dot.r}" fill="${colors.text}"/></g>`;

/** Two eyes of a skin, read and ready to be moved. */
class Pair {
  readonly eyes: { parts: EyeParts<Part>; paint: (canvas: SkCanvas) => void }[];
  /** Whoever draws them now is told when something of them has changed. */
  changed: () => void = () => undefined;

  constructor(readonly name: EyesName) {
    const changed = () => this.changed();
    const skin = name === "eyes" ? undefined : EYE_SKINS[name];
    const ball = pathOf(`M-${R} 0A${R} ${R} 0 1 0 ${R} 0A${R} ${R} 0 1 0 -${R} 0Z`)!;
    this.eyes = ([0, 1] as const).map((eye) => {
      const { root, named, moving } = read(skin ? skin.body(`${eye}-`, eye) : CLASSIC, changed);
      const find = (key: string) => moving.get(key)!;
      const [group, lid] = [new Part("g", changed), new Part("rect", changed)];
      const inside = skin
        ? { paint: skin.animate(find, eye), grain: skin.grain }
        : { reflection: find("reflection"), shade: find("shade"), deep: find("deep"), pupil: find("pupil"), glint: find("glint"), spark: find("spark") };
      group.children.push(root);
      return {
        parts: { cx: LEFT + eye * (2 * R + GAP), cy: 0, group, lid, ...inside },
        paint: (canvas) => {
          const count = canvas.save();
          group.within(canvas, () => {
            canvas.clipRect({ x: -R - 4, y: lid.number("y"), width: 2 * R + 8, height: lid.number("height") }, ClipOp.Intersect, true);
            if (!skin?.grain) canvas.clipPath(ball, ClipOp.Intersect, true);
            root.paint(canvas, named);
          });
          canvas.restoreToCount(count);
        },
      };
    });
  }

  /** Reading a skin takes longer than a drawing of the screen: those that nobody shows any more are kept for the next time. */
  private static readonly free = new Map<EyesName, Pair>();
  static take(name: EyesName) {
    const known = Pair.free.get(name);
    Pair.free.delete(name);
    return known ?? new Pair(name);
  }
  static isReady = (name: EyesName) => Pair.free.has(name);
  leave() {
    this.changed = () => undefined;
    Pair.free.set(this.name, this);
  }
}

/** Two eyes and their stars, on a picture drawn again when something of them has changed. */
class Scene {
  private readonly pair: Pair;
  private readonly stars = new Set<Part>();
  private isAsked = false;
  private isGone = false;
  readonly mascot: Mascot;

  constructor(
    name: EyesName,
    isStill: boolean,
    private readonly show: (picture: SkPicture) => void,
  ) {
    this.pair = Pair.take(name);
    this.pair.changed = () => this.ask();
    this.mascot = new Mascot(
      this.pair.eyes.map(({ parts }) => parts),
      { radius: R, still: isStill, star: (isWhite) => this.star(isWhite) },
    );
    this.paint();
  }

  destroy() {
    this.mascot.destroy();
    this.isGone = true;
    this.pair.leave();
  }

  private star(isWhite: boolean) {
    const star = new Part("path", () => this.ask());
    star.setAttribute("d", STAR);
    star.setAttribute("fill", isWhite ? colors.text : colors.lilac);
    this.stars.add(star);
    return Object.assign(star, { remove: () => (this.stars.delete(star), this.ask()) });
  }

  /** Several attributes change together: one picture for all of them. */
  private ask() {
    if (this.isAsked || !(this.mascot as Mascot | undefined)) return;
    this.isAsked = true;
    void Promise.resolve().then(() => {
      this.isAsked = false;
      if (!this.isGone) this.paint();
    });
  }

  private paint() {
    this.show(
      createPicture((canvas) => {
        this.pair.eyes.forEach((eye) => eye.paint(canvas));
        this.stars.forEach((star) => star.paint(canvas, new Map()));
      }),
    );
  }
}

/** Reads a skin and draws it once, while nobody waits: the eyes that come next with it are there at once. */
export function prepareEyes(skin: string | null | undefined) {
  const name = eyesOf(skin);
  requestIdleCallback(() => {
    if (!Pair.isReady(name)) new Scene(name, true, () => undefined).destroy();
  });
}

/** The eyes of Choosy. A touch makes them jump, or now and then play another mood. They stay at rest with "reduce motion". */
export function Eyes({ height, skin, life = "lively", isOnlySeen = false, isAway = false, onTouch, lids, style, ref }: EyesProps) {
  const isReduced = useReducedMotion();
  const isSeen = useIsFocused() && !isAway;
  const picture = useSharedValue<SkPicture | null>(null);
  const mascot = useRef<Mascot | null>(null);
  const name = eyesOf(skin);
  const scale = height / VIEW.height;

  useEffect(() => {
    const scene = new Scene(name, isReduced || life === "still", (next) => picture.set(next));
    const made = scene.mascot;
    mascot.current = made;
    if (life === "calm" || life === "lively") made.live(life === "lively" ? LIVELY : CALM);
    return () => {
      scene.destroy();
      mascot.current = null;
    };
  }, [name, life, isReduced, picture]);
  // Under another screen, they cost nothing.
  useEffect(() => mascot.current?.show(isSeen, R * scale), [isSeen, scale, name, life, isReduced]);

  useImperativeHandle(
    ref,
    () => ({
      play: (mood) => void mascot.current?.play(mood),
      hold: (gaze, now) => mascot.current?.hold(gaze, now),
      shut: (closed) => mascot.current?.shut(closed),
      poke: () => void mascot.current?.poke(),
    }),
    [],
  );

  return (
    <Pressable
      accessible={!isOnlySeen}
      accessibilityLabel={t("The eyes of Choosy")}
      disabled={isOnlySeen}
      onPress={onTouch ?? (() => void mascot.current?.poke())}
      style={[{ width: VIEW.width * scale, height }, style]}
    >
      <Drawing picture={picture} scale={scale} lids={lids} />
    </Pressable>
  );
}

/** What the lids leave when open, from the middle: a little more than an eye, which moves. */
const OPEN = R * 1.1;

function Drawing({ picture, scale, lids }: { picture: SharedValue<SkPicture | null>; scale: number; lids?: SharedValue<Lids> }) {
  const [x, top, bottom] = [AROUND.x * scale, AROUND.top * scale, AROUND.bottom * scale];
  const [middleX, middleY] = [x + (VIEW.width * scale) / 2, top + VIEW.middle * scale];
  const transform = useDerivedValue(() => [{ translateX: middleX }, { translateY: middleY }, { scaleX: scale * (lids?.value.across ?? 1) }, { scaleY: scale * (lids?.value.high ?? 1) }]);
  const seen = useDerivedValue(() => {
    const { top: shut, bottom: raised } = lids?.value ?? { top: 0, bottom: 0 };
    // Open, they cut nothing: a startled eye is larger.
    const [from, to] = [shut ? OPEN * (2 * shut - 1) : -VIEW.height, raised ? OPEN * (1 - 2 * raised) : VIEW.height];
    return { x: -VIEW.width, y: from, width: 2 * VIEW.width, height: Math.max(0, to - from) };
  });
  const shown = useDerivedValue(() => picture.value ?? createPicture(() => undefined));
  return (
    <Canvas style={{ position: "absolute", left: -x, right: -x, top: -top, bottom: -bottom }} pointerEvents="none">
      <Group transform={transform} clip={lids && seen}>
        <Picture picture={shown} />
      </Group>
    </Canvas>
  );
}
