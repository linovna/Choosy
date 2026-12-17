import { use, useImperativeHandle, useRef, type ComponentProps } from "react";
import { EYES_LAYER, MascotEyes, useEyeSkin, type MascotHandle } from "@/components/mascot";
import { cn } from "@/lib/cn";
import { WornEyes } from "@/lib/worn-skin";

/**
 * The outlines of "ch" and "sy" in the title font (Bricolage Grotesque 800), each with its place on the line.
 * The two o's of "choosy" are the eyes.
 */
const LETTERS: Record<"before" | "after", [x: number, outline: string][]> = {
  before: [
    [0.0, "M43.8 2.1Q33 2.1 25.3 -1.1Q17.6 -4.4 12.7 -10.2Q7.9 -15.9 5.6 -23.3Q3.3 -30.8 3.3 -39.1Q3.3 -47.6 5.6 -55.2Q7.9 -62.9 12.7 -69Q17.4 -75.2 25.1 -78.6Q32.7 -82.1 43.5 -82.1Q56.2 -82.1 64 -77.3Q71.8 -72.6 74.9 -65Q78 -57.4 76.7 -48.6L55.5 -47Q55.8 -52.4 54.3 -56Q52.9 -59.5 50 -61.3Q47.1 -63 43 -63Q39.4 -63 36.6 -61.7Q33.8 -60.3 31.9 -57.5Q30 -54.7 29 -50.5Q28 -46.2 28 -40.3Q28 -32.7 29.8 -27.3Q31.5 -21.8 35.1 -18.9Q38.6 -16.1 44.1 -16.1Q49.7 -16.1 52.6 -18.8Q55.5 -21.5 56.4 -25.7Q57.3 -29.8 56.7 -33.9L79.2 -32.9Q80.2 -26.2 78.6 -19.9Q77.1 -13.6 72.8 -8.6Q68.5 -3.6 61.3 -0.8Q54.1 2.1 43.8 2.1Z"],
    [81.67, "M5.5 0V-42.3V-106.1H30V-86.1Q30 -82.9 29.6 -77.7Q29.2 -72.4 28.6 -66.5Q27.9 -60.6 27.2 -55.2Q26.5 -49.8 26.1 -46.2H27.4Q28.8 -58.8 32.1 -66.7Q35.5 -74.7 41.2 -78.4Q47 -82.1 55.2 -82.1Q68 -82.1 74.2 -73Q80.5 -63.8 80.5 -45.3V0H55.9V-44.2Q55.9 -52.7 53.6 -56.7Q51.4 -60.6 46.2 -60.6Q41.7 -60.6 38 -57.2Q34.4 -53.8 32.2 -46.4Q30 -38.9 30 -27.1V0Z"],
  ],
  after: [
    [365.82, "M40.5 2.1Q32.4 2.1 25.5 0.5Q18.6 -1.1 13.6 -4.5Q8.5 -8 5.8 -13.9Q3.2 -19.7 3.6 -28L25 -29.8Q25.3 -24.8 27.3 -21.6Q29.2 -18.3 32.7 -16.8Q36.2 -15.3 41.2 -15.3Q45.9 -15.3 49.3 -16.9Q52.7 -18.5 52.7 -22.3Q52.7 -24.2 51.5 -25.5Q50.3 -26.8 47 -28Q43.8 -29.1 37.6 -30.6Q29.8 -32.6 23.6 -34.5Q17.4 -36.5 13 -39.2Q8.6 -42 6.4 -46Q4.1 -50 4.1 -55.9Q4.1 -64.2 8.6 -70.1Q13 -75.9 20.9 -79Q28.8 -82.1 39.1 -82.1Q48.3 -82.1 56.4 -79.2Q64.4 -76.4 69 -69.8Q73.6 -63.3 72.4 -52.6L51.5 -50.6Q52 -55 50.3 -58.1Q48.6 -61.2 45.5 -62.8Q42.3 -64.4 37.7 -64.4Q32.6 -64.4 29.8 -62.5Q27 -60.6 27 -57.7Q27 -55.5 28.7 -53.9Q30.5 -52.3 34.2 -51.1Q37.9 -50 43.8 -48.6Q48.9 -47.6 54.5 -45.9Q60.2 -44.2 65 -41.4Q69.8 -38.6 72.9 -34.1Q75.9 -29.5 75.9 -22.6Q75.9 -15.2 71.8 -9.5Q67.7 -3.9 59.8 -0.9Q52 2.1 40.5 2.1Z"],
    [443.85, "M34.1 23.6Q29.5 23.6 24.1 22.9Q18.6 22.1 13.2 20.5Q7.7 18.8 3 16.2L8.6 -8.5Q14.1 -3.3 20.8 -1.2Q27.6 0.9 32.9 0.9Q40.3 0.9 45.4 -2Q50.5 -5 53 -10.7Q55.6 -16.4 55.6 -24.5V-38.5H54.2Q53.9 -27.9 50.8 -21.1Q47.7 -14.4 42.4 -11.2Q37.1 -8 30.2 -8Q21.5 -8 15.8 -12.4Q10.2 -16.8 7.3 -25.6Q4.4 -34.4 4.4 -47.6V-80H28.8V-53.9Q28.8 -41.1 31.5 -35.2Q34.2 -29.2 40.2 -29.2Q43.2 -29.2 45.5 -30.8Q47.9 -32.4 49.4 -35.7Q50.9 -38.9 51.7 -43.9Q52.4 -48.8 52.4 -55.3V-80H76.8V-23.6Q76.8 -15.5 75.2 -8.3Q73.5 -1.1 70.2 4.8Q66.8 10.6 61.7 14.8Q56.7 19.1 49.8 21.4Q42.9 23.6 34.1 23.6Z"],
  ],
};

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
    <svg viewBox="0 -108 525.52 134" className={cn("h-7 w-auto overflow-visible text-foreground", EYES_LAYER, className)}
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
      <MascotEyes key={skin ? name : "eyes"} skin={skin} x={215.82} y={-45} r={47} gap={5} life={life} follow={follow} onStartle={jolt} ref={eyes} />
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
