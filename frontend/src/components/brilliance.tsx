import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

/** Around a diamond: where each spark is and how large, in % of its width. */
const SPARKS = [
  { x: 82, y: 14, size: 34, colour: "#ffffff" },
  { x: 10, y: 30, size: 24, colour: "#b4f0ff" },
  { x: 62, y: 92, size: 26, colour: "#ffffff" },
  { x: 97, y: 58, size: 20, colour: "#c78bff" },
  { x: 24, y: 84, size: 18, colour: "#ffd3f3" },
  { x: 38, y: 4, size: 16, colour: "#c78bff" },
  { x: 48, y: 44, size: 22, colour: "#ffffff" },
  { x: 2, y: 62, size: 14, colour: "#ffd3f3" },
];

/** Still invisible: `shine` lights them. `twinkles`: one sparkles now and then, on its own. */
export function Sparks({ twinkles }: { twinkles: boolean }) {
  return SPARKS.map(({ x, y, size, colour }, i) => (
    <svg
      key={i}
      data-spark
      viewBox="-1 -1 2 2"
      className={cn("pointer-events-none absolute -translate-1/2 scale-0", twinkles && "motion-safe:animate-twinkle")}
      style={{ left: `${x}%`, top: `${y}%`, width: `${size}%`, height: `${size}%`, animationDelay: `${(i * 1.7) % 6}s` }}
    >
      <path d="M0-1Q0 0 1 0Q0 0 0 1Q0 0-1 0Q0 0 0-1Z" fill={colour} stroke={colour} strokeWidth={0.06} />
    </svg>
  ));
}

/** The light that crosses a diamond, split as by a prism, and the facets that catch it. Cut to the shape of the trophy. */
export function Glint({ shape, facets }: { shape: string | undefined; facets: string[] }) {
  const mask: CSSProperties = shape ? { maskImage: `url("${shape}")`, maskSize: "100% 100%" } : { borderRadius: "50%" };
  return (
    <>
      {facets.map((url) => (
        <img key={url} data-facets src={url} alt="" draggable={false} className="absolute inset-0 size-full opacity-0" />
      ))}
      <span data-glint className="prism-light absolute inset-0 opacity-0" style={mask} />
    </>
  );
}

const SWEEP = 750;
const SPARK = 800;

/** What a diamond does besides its motion, which lasts `ms`: it swells and glows, light crosses it twice, and sparks fly. */
export function shine(diamond: HTMLElement, ms: number, delay: number) {
  const width = diamond.offsetWidth;
  const glow = (colour: string) => `drop-shadow(0 0 ${Math.round(width * 0.14)}px ${colour})`;
  const peak = delay + ms * 0.4;
  diamond.animate(
    [
      { offset: 0.3, scale: "1.16", filter: glow("#4fc9f5") },
      { offset: 0.55, scale: "1.1", filter: glow("#c78bff") },
      { offset: 0.8, scale: "1.04", filter: glow("#ffb8ec") },
    ],
    { duration: ms * 0.4 + SWEEP * 2, delay, easing: "ease-in-out" },
  );
  diamond
    .querySelector("[data-glint]")
    ?.animate([{ backgroundPosition: "130% 0", opacity: 1 }, { backgroundPosition: "-30% 0", opacity: 1 }], { duration: SWEEP, delay: peak, iterations: 2, easing: "ease-in-out" });
  diamond.querySelectorAll("[data-facets]").forEach((facets, i) => {
    facets.animate([{ opacity: 0 }, { opacity: 0.95 }, { opacity: 0 }], { duration: 300, delay: peak + i * 110, iterations: 4, easing: "ease-in-out" });
  });
  diamond.querySelectorAll<SVGElement>("[data-spark]").forEach((spark, i) => {
    const { x, y } = SPARKS[i]!;
    // Each one leaves the heart of the diamond for its place.
    const from = `${((50 - x) / 100) * width * 0.6}px, ${((50 - y) / 100) * width * 0.6}px`;
    spark.animate(
      [
        { transform: `translate(${from}) scale(0) rotate(-60deg)`, scale: "1", opacity: 1 },
        { transform: "translate(0, 0) scale(1.25) rotate(15deg)", scale: "1", opacity: 1, offset: 0.55 },
        { transform: "translate(0, 0) scale(0) rotate(80deg)", scale: "1", opacity: 1 },
      ],
      { duration: SPARK, delay: peak + i * 90, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  });
}
