/**
 * For what moves as long as a song is heard, so for most of a session of duels. An animation without an end is drawn at each image of the
 * screen, up to 120 times a second, and warms the phone: this one asks for a drawing thirty times a second, the same one for all, and
 * leaves the screen at rest in between. For a movement that is small or slow; what follows a finger stays an animation.
 */
const PACE = 33;

const all = new Map<(ms: number) => void, number>();
let timer: ReturnType<typeof setInterval> | undefined;

function tick() {
  const now = performance.now();
  all.forEach((start, draw) => draw(now - start));
}

/** Calls `draw` with the time since then, in ms, until what it returns is called. */
export function onClock(draw: (ms: number) => void): () => void {
  all.set(draw, performance.now());
  timer ??= setInterval(tick, PACE);
  return () => {
    all.delete(draw);
    if (all.size > 0) return;
    clearInterval(timer);
    timer = undefined;
  };
}

/** There and back, from 0 to 1 and slower at both ends, each way in `half` ms. */
export function swing(ms: number, half: number) {
  "worklet";
  const at = Math.max(0, ms) / half;
  const part = 1 - Math.abs((at % 2) - 1);
  return part < 0.5 ? 2 * part * part : 1 - 2 * (1 - part) ** 2;
}
