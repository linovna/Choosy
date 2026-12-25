import { use, useImperativeHandle, useRef, type ComponentProps } from "react";
import { EYES_LAYER, MascotEyes, useEyeSkin, type MascotHandle } from "@/components/mascot";
import { cn } from "@/lib/cn";
import { LETTERS, WORDMARK } from "@choosy/shared/wordmark";
import { WornEyes } from "@/lib/worn-skin";

type LogoProps = { className?: string } & Pick<ComponentProps<typeof MascotEyes>, "life" | "follow" | "ref">;

/**
 * The name, with the mascot's eyes for its two o's. They blink and glance; a click on the name makes them react. In the app they
 * wear the skin this person chose, and the classic one until its drawing is there: the name is never without its o's.
 */
export function Logo({ className, life = "calm", follow, ref }: LogoProps) {
  const eyes = useRef<MascotHandle>(null);
  const { name, skin } = useEyeSkin(use(WornEyes));
  useImperativeHandle(
    ref,
    () => ({
      play: (mood) => eyes.current?.play(mood),
      hold: (gaze, now) => eyes.current?.hold(gaze, now),
      shut: (closed) => eyes.current?.shut(closed),
      poke: () => eyes.current?.poke(),
    }),
    [],
  );
  const before = useRef<SVGGElement>(null);
  const after = useRef<SVGGElement>(null);
  // The letters step aside when the eyes jump.
  const jolt = () =>
    [before, after].forEach((letters, i) =>
      letters.current?.animate?.(
        [{ transform: "none" }, { transform: `translate(${i ? 9 : -9}px, -4px)`, offset: 0.14 }, { transform: "none" }],
        { duration: 560, easing: "cubic-bezier(0.3, 1.8, 0.5, 1)" },
      ),
    );
  return (
    <svg viewBox={`0 -108 ${WORDMARK.width} 134`} className={cn("h-7 w-auto overflow-visible text-foreground", EYES_LAYER, className)}
      role="img"
      aria-label="Choosy"
      // Anywhere on the name; the eyes answer their own clicks.
      onClick={(event) => (event.target as Element).closest("[data-eyes]") || eyes.current?.poke()}
    >
      {(["before", "after"] as const).map((side) => (
        <g key={side} ref={side === "before" ? before : after} fill="currentColor">
          {LETTERS[side].map(([x, outline]) => (
            <path key={x} d={outline} transform={`translate(${x} 0)`} />
          ))}
        </g>
      ))}
      <MascotEyes key={skin ? name : "eyes"} skin={skin} {...WORDMARK.eyes} life={life} follow={follow} onStartle={jolt} ref={eyes} />
    </svg>
  );
}

/** Two covers side by side, one in front: a duel. Marks the buttons that start one. */
export function DuelIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <rect x="2.2" y="6" width="10.5" height="13" rx="2.6" opacity=".5" transform="rotate(-9 7.5 12.5)" />
      <rect x="11.3" y="5" width="10.5" height="13" rx="2.6" transform="rotate(9 16.5 11.5)" />
    </svg>
  );
}
