import { motion } from "motion/react";
import { useEffect, useRef } from "react";

export interface Point {
  x: number;
  y: number;
}

/** A little longer than the result is shown: it ends behind the next duel. */
const GLOW_MS = 700;
/** In seconds, from the next duel on: the colours hold the screen, then melt into those of the new pair. */
const FADE = { delay: 0.35, duration: 0.9 };
/** How much of the colours shows: a little more than in the background it covers (0.45), so that it is just noticed. */
const LIGHT = 0.68;
/** The cover fills the screen and more, framed like the `Halo`. */
const ZOOM = 1.25;
/** Painted small and enlarged by the browser: everything in it is blurred. */
const PIXELS = 4000;

/** Goes from 0 to 1 with neither a start nor an end that one could notice. */
const ease = (t: number) => (1 - Math.cos(t * Math.PI)) / 2;

interface TakeoverProps {
  /** Where it starts, in the window. */
  origin: Point;
  /** The blurred cover of the winner, a square. */
  cover: HTMLCanvasElement;
}

/**
 * Behind the page, the colours of the winner grow as a round glow until they fill the background. The parent places it
 * between the background and the content, inside `AnimatePresence`.
 */
export function Takeover({ origin, cover }: TakeoverProps) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (ctx) return glow(ctx, origin, cover);
  }, [origin, cover]);

  return (
    <motion.canvas
      ref={canvas}
      data-slot="takeover"
      aria-hidden
      exit={{ opacity: 0, transition: { ...FADE, ease: "easeInOut" } }}
      className="pointer-events-none absolute inset-0 -z-20 size-full"
    />
  );
}

/** The cover as the background shows it: its colours over the page, dimmed. */
function createPaint(width: number, height: number, cover: HTMLCanvasElement, page: string) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = page;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = LIGHT;
  const side = Math.max(width, height) * ZOOM;
  ctx.drawImage(cover, (width - side) / 2, (height - side) / 2, side, side);
  return canvas;
}

/** Grows the glow over the canvas. Returns how to stop it. */
function glow(ctx: CanvasRenderingContext2D, origin: Point, cover: HTMLCanvasElement) {
  const { left, top, width, height } = ctx.canvas.getBoundingClientRect();
  const cell = Math.sqrt((width * height) / PIXELS);
  const columns = (ctx.canvas.width = Math.ceil(width / cell));
  const rows = (ctx.canvas.height = Math.ceil(height / cell));
  const paint = createPaint(columns, rows, cover, getComputedStyle(ctx.canvas).getPropertyValue("--color-page"));
  const x = (origin.x - left) / cell;
  const y = (origin.y - top) / cell;
  // To the farthest corner.
  const reach = Math.hypot(Math.max(x, columns - x), Math.max(y, rows - y));

  let born: number | undefined;
  const tick = (now: number) => {
    born ??= now;
    const t = Math.min(1, (now - born) / GLOW_MS);
    // It fades over the whole length of the screen, so that there is no edge to follow.
    const outer = ease(t) * 2 * reach;
    const mask = ctx.createRadialGradient(x, y, Math.max(0, outer - reach), x, y, Math.max(0.01, outer));
    for (let stop = 0; stop <= 1; stop += 0.125) mask.addColorStop(stop, `rgb(0 0 0 / ${1 - ease(stop)})`);
    ctx.globalCompositeOperation = "copy";
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, columns, rows);
    ctx.globalCompositeOperation = "source-in";
    ctx.drawImage(paint, 0, 0);
    if (t < 1) frame = requestAnimationFrame(tick);
  };
  let frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}
