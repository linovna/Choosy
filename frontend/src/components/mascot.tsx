import { use, useEffect, useEffectEvent, useId, useImperativeHandle, useRef, useState, type Ref } from "react";
import { cn } from "@/lib/cn";
import type { EyeSkin, Find } from "@/lib/eyes/draw";
import { eyesOf } from "@/lib/eyes/names";
import { CALM, LIVELY, Mascot, restPose, SHINE, type EyeParts, type Gaze, type Mood } from "@/lib/mascot";
import { WornEyes } from "@/lib/worn-skin";

/**
 * What a page holds to direct the eyes: `ref.current?.play("delight")` plays a mood, `hold([-0.8, 0.6])` keeps
 * them on something (down and to the left here) until `hold(null)`; `hold(gaze, true)` cuts the mood in progress.
 * `shut(true)` keeps them closed until `shut(false)`. `poke()` is what a click does.
 */
export type MascotHandle = {
  play: (mood: Mood) => void;
  hold: (gaze: Gaze | null, now?: boolean) => void;
  shut: (closed: boolean) => void;
  poke: () => void;
};

type EyesProps = {
  /** Centre of the left eye and radius of each eye, in the units of the surrounding SVG. */
  x: number;
  y: number;
  r: number;
  gap?: number;
  /** "still" never moves, "asked" only plays what it is asked, "calm" blinks and glances, "lively" plays every mood now and then. */
  life?: "still" | "asked" | "calm" | "lively";
  /** The eyes follow the pointer when it comes close to them, or nearly "everywhere": see `BigMascot`. */
  follow?: boolean | "everywhere";
  /** The lowest they look: see `MascotOptions`. */
  lowest?: number;
  /** Called when the eyes are startled, for what stands around them. */
  onStartle?: () => void;
  /** Drawn instead of the classic eyes, for a radius of 40 only. */
  skin?: EyeSkin;
  ref?: Ref<MascotHandle>;
};

/**
 * For the `<svg>` around the eyes: a layer of its own, so that a move repaints the eyes and not the page around them, which
 * may hold a blurred cover.
 */
export const EYES_LAYER = "will-change-transform";

type Nodes = { [Part in "group" | "lid" | "reflection" | "shade" | "deep" | "pupil" | "glint" | "spark"]?: SVGElement };

/** Makes the drawing of a skin ready to be moved by the engine. */
function dress(skin: EyeSkin, { group, lid }: Nodes, eye: 0 | 1) {
  const parts = new Map(Array.from(group!.querySelectorAll<SVGElement>("[data-k]"), (node) => [node.dataset.k, node]));
  const find: Find = (key) => parts.get(key)!;
  return { group, lid, paint: skin.animate(find, eye), grain: skin.grain };
}

/**
 * The two eyes of Choosy, to draw inside an `<svg>`. A click makes them jump, or now and then play another mood.
 * They stay in their resting pose with "reduce motion".
 */
export function MascotEyes({ x, y, r, gap = r * 0.11, life = "calm", follow = false, lowest, onStartle, skin, ref }: EyesProps) {
  const id = useId();
  const nodes = useRef<[Nodes, Nodes]>([{}, {}]);
  const stars = useRef<SVGGElement>(null);
  const mascot = useRef<Mascot | null>(null);
  const startled = useEffectEvent(() => onStartle?.());

  useEffect(() => {
    const eyes = nodes.current.map((parts, i) => ({
      cx: x + i * (2 * r + gap),
      cy: y,
      ...(skin ? dress(skin, parts, i as 0 | 1) : parts),
    })) as EyeParts[];
    const still = life === "still" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const created = new Mascot(eyes, { radius: r, lowest, stars: stars.current, onStartle: startled, still, everywhere: follow === "everywhere" });
    mascot.current = created;
    if (life === "calm" || life === "lively") created.live(life === "lively" ? LIVELY : CALM);
    const move = (event: PointerEvent) => created.lookAt(event.clientX, event.clientY);
    if (follow) window.addEventListener("pointermove", move);
    // Scrolled away, or in the part of the page that another size of screen shows.
    const svg = eyes[0]!.group.ownerSVGElement;
    const sight =
      svg && "IntersectionObserver" in window
        ? new IntersectionObserver(([entry]) =>
            created.show(entry!.isIntersecting, (r * entry!.boundingClientRect.height) / (svg.viewBox.baseVal.height || 1)),
          )
        : null;
    if (svg) sight?.observe(svg);
    return () => {
      sight?.disconnect();
      window.removeEventListener("pointermove", move);
      created.destroy();
      mascot.current = null;
    };
  }, [x, y, r, gap, life, follow, lowest, skin]);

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

  const rest = restPose(r);
  return (
    <g data-eyes onClick={() => void mascot.current?.poke()}>
      {skin && (
        <clipPath id={`${id}-ball`}>
          <circle r={r} />
        </clipPath>
      )}
      {([0, 1] as const).map((i) => {
        const parts = nodes.current[i];
        return (
          <g key={i}>
            <clipPath id={`${id}-${i}`}>
              <rect
                ref={(node) => void (parts.lid = node ?? undefined)}
                x={-r - 4}
                y={rest.lidY}
                width={2 * r + 8}
                height={rest.lidHeight}
              />
            </clipPath>
            <g
              ref={(node) => void (parts.group = node ?? undefined)}
              transform={`translate(${x + i * (2 * r + gap) + rest.dx} ${y + rest.dy})`}
            >
              <g clipPath={`url(#${id}-${i})`}>
                {skin ? (
                  <g clipPath={skin.grain ? undefined : `url(#${id}-ball)`} dangerouslySetInnerHTML={{ __html: skin.body(`${id}-${i}-`, i) }} />
                ) : (
                  <>
                    <circle r={r} className="fill-primary" />
                    <g ref={(node) => void (parts.reflection = node ?? undefined)} transform={rest.reflection.transform}>
                      <path ref={(node) => void (parts.shade = node ?? undefined)} d={rest.reflection.shade} className="fill-primary-shade" />
                      <path ref={(node) => void (parts.deep = node ?? undefined)} d={rest.reflection.deep} className="fill-primary-deep" />
                    </g>
                    <circle ref={(node) => void (parts.pupil = node ?? undefined)} {...rest.pupil} className="fill-page" />
                    <circle ref={(node) => void (parts.glint = node ?? undefined)} {...rest.glint} className="fill-foreground" />
                    <circle ref={(node) => void (parts.spark = node ?? undefined)} {...rest.spark} className="fill-foreground" opacity={0.75} />
                    {/* The lamp does not move: this one stays where it is, over the pupil too. */}
                    <g transform={`scale(${r})`} className="fill-foreground stroke-foreground">
                      <path d={SHINE.stroke} strokeWidth={SHINE.width} strokeLinecap="round" fill="none" />
                      <circle {...SHINE.dot} stroke="none" />
                    </g>
                  </>
                )}
              </g>
            </g>
          </g>
        );
      })}
      <g ref={stars} />
    </g>
  );
}

/** The eyes alone: the symbol of the brand, where the name has no room. */
export function MascotSymbol({ className, ...eyes }: { className?: string } & Omit<EyesProps, "x" | "y" | "r" | "gap">) {
  return (
    <svg viewBox="-90 -48 180 96" className={cn("h-8 w-auto overflow-visible", EYES_LAYER, className)} role="img" aria-label="Choosy">
      <MascotEyes x={-42.2} y={0} r={40} gap={4.4} {...eyes} />
    </svg>
  );
}

let drawings: Promise<typeof import("@/lib/eyes")> | undefined;

/** The eyes in one of their skins. Its drawing comes when it is needed: until then their room is empty. */
export function DressedEyes({ skin, className, ...eyes }: { skin: string | null } & Omit<Parameters<typeof MascotSymbol>[0], "skin">) {
  const name = eyesOf(skin);
  const [skins, setSkins] = useState<typeof import("@/lib/eyes").EYE_SKINS | null>();
  const isPlain = name === "eyes";
  useEffect(() => {
    if (isPlain) return;
    let isShown = true;
    drawings ??= import("@/lib/eyes");
    drawings.then(
      ({ EYE_SKINS }) => isShown && setSkins(EYE_SKINS),
      () => {
        // The classic ones instead, and another try next time.
        drawings = undefined;
        if (isShown) setSkins(null);
      },
    );
    return () => void (isShown = false);
  }, [isPlain]);
  const isWaiting = !isPlain && skins === undefined;
  return <MascotSymbol key={name} skin={isPlain ? undefined : skins?.[name]} className={cn(isWaiting && "invisible", className)} {...eyes} />;
}

/**
 * The eyes large and in the middle of a page, where they are the show: always lively, they follow the pointer nearly everywhere,
 * and wear the skin this person chose. The name and the small eyes never wear one.
 */
export function BigMascot(props: { className?: string; ref?: Ref<MascotHandle> }) {
  return <DressedEyes skin={use(WornEyes)} life="lively" follow="everywhere" {...props} />;
}
