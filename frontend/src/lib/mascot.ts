/**
 * The eyes of Choosy, without React: springs that move two eyes drawn in SVG, and the moods they play.
 * Gaze goes from -1 to 1 on each axis; lids and sizes are fractions of the eye.
 */

/** Every animation the eyes know. `play` runs any of them, used on a page or not yet. */
export const MOODS = ["glance", "around", "hesitate", "startle", "roll", "judge", "delight", "wink", "cross", "doze", "beat", "suggest", "plead", "eager", "peek"] as const;
export type Mood = (typeof MOODS)[number];

/**
 * How often a mood comes up when the eyes are left alone, and how long they wait in between.
 * `ambient` adds what never stops: a slow breath and a twinkle of the glint.
 */
export type Life = { moods: Partial<Record<Mood, number>>; every: [min: number, max: number]; ambient?: boolean };
/** Mostly glances: for a logo that stays next to content. */
export const CALM: Life = { moods: { glance: 8, around: 2, wink: 0.6, cross: 0.3, roll: 0.3, startle: 0.2 }, every: [4000, 10000] };
/** The whole range, a glance more often than a special mood: for a page where the mascot is the show. */
export const LIVELY: Life = {
  moods: { glance: 9, around: 2.5, startle: 0.8, roll: 0.8, judge: 1, delight: 1.2, wink: 1, cross: 0.6, doze: 0.5, beat: 0.9, plead: 0.6 },
  every: [3000, 7500],
  ambient: true,
};

/** What a click may start, and how often: a jump most of the time, now and then something else. */
export const CLICK: Partial<Record<Mood, number>> = { startle: 5, wink: 2, delight: 1.5, roll: 1, cross: 1, judge: 0.8, beat: 0.8, plead: 0.8, hesitate: 0.5 };
/**
 * How close the pointer must come for the eyes to follow it, in pixels of the screen from the nearest eye:
 * the corner of the page around the logo, whatever its size. Over the last `FADE` pixels the gaze leaves
 * rest little by little, so the edge of the zone is not a jump.
 */
export const NEAR = 360;
const FADE = 140;
/**
 * For eyes that follow it everywhere: the part of the screen, at the bottom, where the pointer is too far to be followed,
 * and the part above it where the gaze leaves it little by little. Shares of the height of the window.
 */
const BOTTOM = 0.12;
const BOTTOM_FADE = 0.18;
/** For eyes that only leave out the two bottom corners: the same two parts, from each corner, in shares of both sides. */
const CORNER = 0.2;
const CORNER_FADE = 0.15;

/** Where the eyes follow the pointer: close to them, on the whole screen but its bottom, or but its bottom corners. */
export type Zone = "near" | "everywhere" | "but-corners";

/** How much the gaze follows a pointer there: 1 or more fully, 0 or less not at all. `nearest` is in pixels, from the eyes. */
function shareOf(zone: Zone, nearest: number, clientX: number, clientY: number): number {
  const fromBottom = 1 - clientY / window.innerHeight;
  if (zone === "everywhere") return (fromBottom - BOTTOM) / BOTTOM_FADE;
  if (zone === "near") return (NEAR - nearest) / FADE;
  const fromSide = Math.min(clientX, window.innerWidth - clientX) / window.innerWidth;
  return (Math.hypot(fromSide, fromBottom) - CORNER) / CORNER_FADE;
}

/** Draws a mood from weights. `not` is left out, so that the same one never comes twice in a row. */
export function pickMood(weights: Partial<Record<Mood, number>>, not?: Mood, random = Math.random): Mood {
  const moods = (Object.entries(weights) as [Mood, number][]).filter(([mood]) => mood !== not);
  let pick = random() * moods.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [mood, weight] of moods) {
    pick -= weight;
    if (pick <= 0) return mood;
  }
  return moods[moods.length - 1]?.[0] ?? "glance";
}

/** Where the eyes look at rest: up and to the right, as in the logo. */
export const REST: Gaze = [0.36, -0.12];
export type Gaze = [x: number, y: number];

const CHANNELS = ["gx", "gy", "sx", "sy", "jy", "pr", "lt", "lb", "gl"] as const;
type Channel = (typeof CHANNELS)[number];
/** Stiffness, damping and resting value: gaze, stretch, jump, pupil size, top and bottom lids, glint. */
const SPRINGS: Record<Channel, [stiffness: number, damping: number, rest: number]> = {
  gx: [430, 30, 0],
  gy: [430, 30, 0],
  sx: [380, 15, 1],
  sy: [380, 15, 1],
  jy: [260, 11, 0],
  pr: [240, 16, 1],
  lt: [1100, 52, 0],
  lb: [1100, 52, 0],
  gl: [210, 9, 1],
};

export type Spring = { value: number; target: number; speed: number };

/** One step of a damped spring. Returns whether it still moves. */
export function stepSpring(spring: Spring, stiffness: number, damping: number, dt: number): boolean {
  spring.speed += (stiffness * (spring.target - spring.value) - damping * spring.speed) * dt;
  spring.value += spring.speed * dt;
  if (Math.abs(spring.target - spring.value) > 0.0005 || Math.abs(spring.speed) > 0.005) return true;
  spring.value = spring.target;
  spring.speed = 0;
  return false;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** What to draw for one eye of radius `r`, from the value of each channel. Shared by the first paint and each frame. */
export function pose(r: number, v: Record<Channel, number>) {
  let gx = v.gx;
  let gy = v.gy;
  const length = Math.hypot(gx, gy);
  if (length > 1) {
    gx /= length;
    gy /= length;
  }
  const pupil = r * 0.33 * Math.max(0.3, v.pr);
  const reach = r - pupil - r * 0.09;
  const top = clamp(v.lt, 0, 0.95);
  const bottom = clamp(v.lb, 0, 0.6);
  const height = Math.max(r * 0.1, 2 * r * (1 - top - bottom));
  const glint = Math.max(0, v.gl);
  return {
    dx: gx * r * 0.06,
    dy: v.jy * r + gy * r * 0.04,
    sx: v.sx,
    sy: v.sy,
    lidY: Math.min(r - height, -r + 2 * r * top),
    lidHeight: height,
    /** The pupil fades when the eye is nearly shut, so a closed eye is a plain line. */
    opacity: clamp((1 - top - bottom - 0.1) / 0.14, 0, 1),
    pupil: { cx: gx * reach, cy: gy * reach, r: pupil },
    glint: { cx: gx * reach - pupil * 0.36 - gx * pupil * 0.08, cy: gy * reach - pupil * 0.36 - gy * pupil * 0.08, r: pupil * 0.3 * glint },
    spark: { cx: gx * reach + pupil * 0.4, cy: gy * reach + pupil * 0.3, r: pupil * 0.12 * glint },
  };
}

/** The pose of an eye that looks at `gaze` and does nothing else. */
export function restPose(r: number, gaze: Gaze = REST) {
  const values = Object.fromEntries(CHANNELS.map((c) => [c, SPRINGS[c][2]])) as Record<Channel, number>;
  return pose(r, { ...values, gx: gaze[0], gy: gaze[1] });
}

/** The SVG nodes of one eye, and the centre they are drawn around. */
export type EyeParts = {
  cx: number;
  cy: number;
  group: SVGGElement;
  lid: SVGRectElement;
  pupil: SVGCircleElement;
  glint: SVGCircleElement;
  spark: SVGCircleElement;
};

export type MascotOptions = {
  /** "near" if left out. */
  zone?: Zone;
  radius: number;
  rest?: Gaze;
  /** Where the stars of a delighted mood are added. */
  stars?: SVGGElement | null;
  /** Called when the eyes are startled, for what stands around them. */
  onStartle?: () => void;
  /** Draws the resting pose and never moves: "reduce motion". */
  still?: boolean;
};

const STAR = "M0-1Q.14-.14 1 0Q.14.14 0 1Q-.14.14-1 0Q-.14-.14 0-1Z";
const SVG = "http://www.w3.org/2000/svg";
const CANCELLED = Symbol("cancelled");
const OPEN: [top: number, bottom: number] = [0, 0];
const SHUT: [top: number, bottom: number] = [0.5, 0.44];
/** Eyes kept shut go down, in radii: the two lines lie on what the eyes stand on. */
const DUCKED = 0.82;
type Which = 0 | 1 | undefined;

/** Between two drawings of the breath alone: too slow a movement to need sixty a second. */
const BREATH_MS = 100;
/**
 * Below this radius on screen, in pixels, the breath and the drift of the gaze move by less than half a pixel, as in the
 * logo: nobody sees them, and they would keep the processor busy for as long as the page is open.
 */
const SMALL = 16;

/** Writes an attribute only when it changes by something visible: each write makes the browser lay out and paint the drawing. */
const written = new WeakMap<Element, Record<string, string>>();
function write(node: Element, name: string, value: string) {
  let known = written.get(node);
  if (!known) written.set(node, (known = {}));
  if (known[name] === value) return;
  known[name] = value;
  node.setAttribute(name, value);
}
const short = (value: number) => String(Math.round(value * 100) / 100);
const fine = (value: number) => String(Math.round(value * 1000) / 1000);

// One animation loop for every mascot on the page; it stops when all of them are at rest, and slows down when they only
// breathe.
const moving = new Set<Mascot>();
let frame = 0;
let breath: ReturnType<typeof setTimeout> | undefined;
let last = 0;
function loop(now: number) {
  const dt = clamp((now - last) / 1000, 0.001, 0.034);
  last = now;
  frame = 0;
  let active = false;
  for (const mascot of moving) {
    if (mascot.step(dt)) active = true;
    else if (!mascot.breathes) moving.delete(mascot);
  }
  if (active) frame = requestAnimationFrame(loop);
  else if (moving.size) breath = setTimeout(start, BREATH_MS);
}
/** At full speed, even when the loop was only breathing. */
function start() {
  clearTimeout(breath);
  if (frame) return;
  last = performance.now();
  frame = requestAnimationFrame(loop);
}

export class Mascot {
  private readonly eyes: { parts: EyeParts; springs: Record<Channel, Spring> }[];
  private readonly rest: Gaze;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  /** Changes each time a mood starts or is cut: what waits for the old one stops there. */
  private generation = 0;
  private busy = false;
  private asked = false;
  private noBlink = false;
  private lid: [number, number] = [0, 0];
  private base: Gaze;
  private held: Gaze | null = null;
  private closed = false;
  private life: Life | null = null;
  private lastPointer = -Infinity;
  private following = false;
  private seen = true;
  private small = false;
  private poked?: Mood;

  constructor(
    eyes: EyeParts[],
    private readonly options: MascotOptions,
  ) {
    this.rest = options.rest ?? REST;
    this.base = this.rest;
    this.eyes = eyes.map((parts) => ({
      parts,
      springs: Object.fromEntries(
        CHANNELS.map((c) => {
          const value = c === "gx" ? this.rest[0] : c === "gy" ? this.rest[1] : SPRINGS[c][2];
          return [c, { value, target: value, speed: 0 }];
        }),
      ) as Record<Channel, Spring>,
    }));
    this.draw();
  }

  /** Plays a mood now, cutting the one in progress. Resolves when it ends or is cut. */
  async play(mood: Mood, asked = true): Promise<void> {
    if (this.options.still) return;
    this.generation++;
    this.reset();
    this.busy = true;
    this.asked = asked;
    const generation = this.generation;
    if (this.closed && mood !== "peek") {
      this.lids(...OPEN);
      this.set("jy", 0);
    }
    try {
      await this.moods[mood]();
    } catch (error) {
      if (error !== CANCELLED) throw error;
    }
    if (generation !== this.generation) return;
    this.busy = false;
    if (this.closed) this.restLids();
    this.idleSoon();
  }

  /** Answers a click with one of the moods of `CLICK`, never the same twice in a row. */
  poke(): Promise<void> {
    this.poked = pickMood(CLICK, this.poked);
    return this.play(this.poked);
  }

  /** Lets the eyes live on their own: blinks, glances, and now and then a mood of `life`. */
  live(life: Life) {
    if (this.options.still) return;
    this.life = life;
    this.blinkSoon();
    this.driftSoon();
    this.idleSoon();
    if (life.ambient) this.wake();
  }

  /**
   * Keeps the eyes on a direction, for a page that shows them something: a mood played meanwhile comes back
   * to it. `null` lets them go back to rest and to their own life. `now` cuts the mood in progress: the person
   * did something.
   */
  hold(gaze: Gaze | null, now = false) {
    if (this.options.still) return;
    this.held = gaze;
    if (now && this.busy) {
      this.generation++;
      this.busy = false;
      this.reset();
    } else if (!this.busy) this.home();
    if (!gaze) this.idleSoon();
  }

  /** Keeps the eyes down and shut until told otherwise: not to look at something. A mood wakes them, then they shut again. */
  shut(closed: boolean) {
    if (this.options.still) return;
    this.closed = closed;
    if (!this.busy) this.restLids();
  }

  /**
   * Follows a point of the screen while it is close enough to the eyes, each eye on its own; further away,
   * the eyes go back to rest. Cuts a mood the eyes started by themselves.
   */
  lookAt(clientX: number, clientY: number) {
    if (this.options.still || !this.seen) return;
    const r = this.options.radius;
    const offsets = this.eyes.map(({ parts }) => {
      const matrix = parts.group.ownerSVGElement?.getScreenCTM?.();
      if (!matrix) return null;
      const scale = Math.hypot(matrix.a, matrix.b) || 1;
      return [
        (clientX - (matrix.a * parts.cx + matrix.c * parts.cy + matrix.e)) / scale,
        (clientY - (matrix.b * parts.cx + matrix.d * parts.cy + matrix.f)) / scale,
        scale,
      ] as const;
    });
    if (offsets.includes(null)) return;
    const nearest = Math.min(...offsets.map((offset) => Math.hypot(offset![0], offset![1]) * offset![2]));
    const share = Math.min(1, shareOf(this.options.zone ?? "near", nearest, clientX, clientY));
    if (share <= 0) {
      if (this.following) {
        this.following = false;
        if (!this.busy) this.home();
      }
      return;
    }
    this.lastPointer = performance.now();
    if (this.busy) {
      if (this.asked) return;
      this.generation++;
      this.reset();
      this.busy = false;
      this.idleSoon();
    }
    this.following = true;
    const [restX, restY] = this.held ?? this.rest;
    offsets.forEach((offset, i) => {
      const [dx, dy] = offset!;
      const distance = Math.hypot(dx, dy) || 1;
      const pull = Math.min(1, (distance / (distance + r * 1.6)) * 1.25) / distance;
      this.look(restX + (dx * pull - restX) * share, restY + (dy * pull - restY) * share, i as Which);
    });
  }

  /** Whether the eyes are in sight, and their radius on screen. Out of sight, they stop drawing: their moods cost nothing. */
  show(seen: boolean, radius: number) {
    this.seen = seen;
    this.small = radius < SMALL;
    if (seen) this.wake();
    else moving.delete(this);
  }

  /** Stops everything: to call when the eyes leave the page. */
  destroy() {
    this.generation++;
    this.life = null;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    moving.delete(this);
    if (!moving.size) {
      clearTimeout(breath);
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  get breathes() {
    return Boolean(this.life?.ambient) && !this.small;
  }

  /** Advances the springs and redraws. Returns whether something still moves, apart from the breath. */
  step(dt: number): boolean {
    let active = false;
    for (const { springs } of this.eyes)
      for (const c of CHANNELS)
        for (let n = 0; n < 2; n++) if (stepSpring(springs[c], SPRINGS[c][0], SPRINGS[c][1], dt / 2)) active = true;
    this.draw();
    return active;
  }

  private draw() {
    const r = this.options.radius;
    const seconds = this.breathes ? performance.now() / 1000 : null;
    this.eyes.forEach(({ parts, springs }, i) => {
      const values = Object.fromEntries(CHANNELS.map((c) => [c, springs[c].value])) as Record<Channel, number>;
      // Each eye breathes and twinkles a little out of step with the other.
      const breath = seconds === null ? 1 : 1 + 0.012 * Math.sin(seconds * 1.7 + i * 1.3);
      if (seconds !== null) values.gl *= 1 + 0.1 * Math.sin(seconds * 5 + i * 3.9);
      const p = pose(r, values);
      write(parts.group, "transform", `translate(${short(parts.cx + p.dx)} ${short(parts.cy + p.dy)}) scale(${fine(p.sx * breath)} ${fine(p.sy * breath)})`);
      write(parts.lid, "y", short(p.lidY));
      write(parts.lid, "height", short(p.lidHeight));
      for (const [node, circle, opacity] of [
        [parts.pupil, p.pupil, p.opacity],
        [parts.glint, p.glint, p.opacity],
        [parts.spark, p.spark, p.opacity * 0.75],
      ] as const) {
        write(node, "cx", short(circle.cx));
        write(node, "cy", short(circle.cy));
        write(node, "r", short(circle.r));
        write(node, "opacity", fine(opacity));
      }
    });
  }

  private wake() {
    if (typeof requestAnimationFrame !== "function" || !this.seen) return;
    moving.add(this);
    start();
  }

  private set(channel: Channel, target: number, which?: Which) {
    this.eyes.forEach(({ springs }, i) => {
      if (which === undefined || which === i) springs[channel].target = target;
    });
    this.wake();
  }

  private kick(channel: Channel, speed: number, which?: Which) {
    this.eyes.forEach(({ springs }, i) => {
      if (which === undefined || which === i) springs[channel].speed += speed;
    });
    this.wake();
  }

  private look(x: number, y: number, which?: Which) {
    this.set("gx", x, which);
    this.set("gy", y, which);
  }

  /** Both eyes look the same way. */
  private gaze(x: number, y: number) {
    this.base = [x, y];
    this.look(x, y);
  }

  private home() {
    this.gaze(...(this.held ?? this.rest));
  }

  private lids(top: number, bottom: number) {
    this.lid = [top, bottom];
    this.set("lt", top);
    this.set("lb", bottom);
  }

  private reset() {
    for (const c of CHANNELS) if (c !== "gx" && c !== "gy") this.set(c, SPRINGS[c][2]);
    this.restLids();
    this.noBlink = false;
    this.home();
  }

  private restLids() {
    this.lids(...(this.closed ? SHUT : OPEN));
    this.set("jy", this.closed ? DUCKED : 0);
  }

  private later(run: () => void, ms: number) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      run();
    }, ms);
    this.timers.add(timer);
  }

  /** Waits inside a mood; rejects when the mood was cut meanwhile. */
  private wait(ms: number): Promise<void> {
    const generation = this.generation;
    return new Promise((resolve, reject) => this.later(() => (generation === this.generation ? resolve() : reject(CANCELLED)), ms));
  }

  private blink(which?: Which, hold = 95): Promise<void> {
    this.set("lt", 0.5, which);
    this.set("lb", 0.44, which);
    this.set("sx", 1.07, which);
    return new Promise((resolve) =>
      this.later(() => {
        if (!this.noBlink) {
          this.set("lt", this.lid[0], which);
          this.set("lb", this.lid[1], which);
        }
        this.set("sx", 1, which);
        this.later(resolve, 130);
      }, hold),
    );
  }

  private blinkSoon() {
    this.later(
      () => {
        if (!this.life) return;
        if (!this.noBlink) {
          void this.blink();
          if (Math.random() < 0.2) this.later(() => this.noBlink || void this.blink(), 270);
        }
        this.blinkSoon();
      },
      1800 + Math.random() * 3200,
    );
  }

  /** Between two moods, the gaze never stays perfectly still. */
  private driftSoon() {
    this.later(
      () => {
        if (!this.life) return;
        if (!this.busy && !this.following && !this.small) this.look(this.base[0] + (Math.random() - 0.5) * 0.09, this.base[1] + (Math.random() - 0.5) * 0.07);
        this.driftSoon();
      },
      400 + Math.random() * 1200,
    );
  }

  private idleTimer = false;
  private idleSoon() {
    if (!this.life || this.idleTimer) return;
    this.idleTimer = true;
    const [min, max] = this.life.every;
    this.later(
      () => {
        this.idleTimer = false;
        if (!this.life || this.busy || this.held) return;
        // The pointer moved a moment ago: keep looking at it, then come back.
        if (performance.now() - this.lastPointer < 2200) return this.idleSoon();
        if (this.following) {
          this.following = false;
          this.home();
        }
        void this.play(pickMood(this.life.moods), false);
      },
      min + Math.random() * (max - min),
    );
  }

  private sparkle(which?: Which) {
    const layer = this.options.stars;
    const first = this.eyes[0]?.parts;
    const other = this.eyes[1]?.parts;
    if (!layer || !first || !other) return;
    const r = this.options.radius;
    for (let i = 0; i < (which === undefined ? 5 : 2); i++) {
      const cx =
        which === undefined
          ? (first.cx + other.cx) / 2 + (Math.random() - 0.5) * r * 5.2
          : (which ? other : first).cx + r * (0.9 + Math.random() * 0.5);
      const cy = first.cy - r * (0.7 + Math.random() * 0.9);
      const group = document.createElementNS(SVG, "g");
      group.setAttribute("transform", `translate(${cx} ${cy}) scale(${r * (0.14 + Math.random() * 0.2)})`);
      const star = document.createElementNS(SVG, "path");
      star.setAttribute("d", STAR);
      star.setAttribute("fill", Math.random() < 0.5 ? "var(--color-foreground)" : "var(--color-primary-text)");
      star.setAttribute("opacity", "0");
      star.style.transformBox = "fill-box";
      star.style.transformOrigin = "center";
      group.append(star);
      layer.append(group);
      star.animate?.(
        [
          { transform: "scale(0) rotate(-40deg)", opacity: 0 },
          { transform: "scale(1.15) rotate(0deg)", opacity: 1, offset: 0.35 },
          { transform: "scale(0) rotate(50deg)", opacity: 0 },
        ],
        { duration: 850, delay: i * 70, easing: "ease-out" },
      );
      this.later(() => group.remove(), 1500);
    }
  }

  private readonly moods: Record<Mood, () => Promise<void>> = {
    /** A contented hop, heavy lids, then wide awake again: a look at each side below, and one at the person. */
    suggest: async () => {
      this.gaze(0, 0.1);
      this.lids(0, 0.24);
      this.kick("jy", -5);
      await this.wait(650);
      this.lids(0.34, 0.2);
      this.gaze(0, 0.45);
      await this.wait(1000);
      this.lids(0, 0);
      this.kick("jy", -4);
      this.set("pr", 1.25);
      this.gaze(-0.75, 0.75);
      await this.wait(800);
      this.gaze(0.75, 0.75);
      await this.wait(800);
      this.gaze(0, 0);
      await this.wait(300);
      void this.blink();
      await this.wait(600);
      this.set("pr", 1);
      this.home();
      await this.wait(300);
    },
    /** One or two quick looks somewhere else. */
    glance: async () => {
      for (let i = 0, n = Math.random() < 0.5 ? 2 : 1; i < n; i++) {
        const angle = Math.random() * 2 * Math.PI;
        const far = 0.55 + Math.random() * 0.45;
        this.gaze(Math.cos(angle) * far, Math.sin(angle) * far * 0.8);
        await this.wait(450 + Math.random() * 700);
      }
      this.home();
      await this.wait(250);
    },
    /** Left, right, up, down: a look around. */
    around: async () => {
      this.gaze(-0.95, 0.05);
      await this.wait(650);
      void this.blink();
      this.gaze(0.95, 0.05);
      await this.wait(750);
      this.gaze(0.15, -0.95);
      await this.wait(600);
      this.gaze(0, 0.9);
      await this.wait(450);
      void this.blink();
      this.home();
      await this.wait(300);
    },
    /** From one side to the other and back, looking down: which of the two? */
    hesitate: async () => {
      const first = Math.random() < 0.5 ? -0.8 : 0.8;
      this.gaze(first, 0.6);
      await this.wait(750);
      this.gaze(-first, 0.6);
      await this.wait(800);
      if (Math.random() < 0.6) {
        this.gaze(first, 0.6);
        await this.wait(600);
      }
      this.home();
      await this.wait(300);
    },
    /** A jump with wide eyes and small pupils, two nervous looks, two blinks. */
    startle: async () => {
      this.options.onStartle?.();
      this.lids(0, 0);
      this.gaze(0, -0.05);
      this.set("pr", 0.5);
      this.set("sx", 1.2);
      this.set("sy", 1.27);
      this.kick("jy", -6);
      this.kick("gl", 6);
      await this.wait(430);
      this.set("sx", 1.08);
      this.set("sy", 1.08);
      this.gaze(-0.85, 0);
      await this.wait(230);
      this.gaze(0.85, 0);
      await this.wait(260);
      this.gaze(0, 0);
      await this.wait(200);
      this.set("sx", 1);
      this.set("sy", 1);
      this.set("pr", 1);
      await this.wait(250);
      await this.blink();
      await this.wait(110);
      await this.blink();
      this.home();
      await this.wait(200);
    },
    /** Eyes to the sky, all the way round. */
    roll: async () => {
      for (let i = 0; i <= 26; i++) {
        const angle = -Math.PI / 2 + (i / 26) * 2 * Math.PI;
        this.gaze(Math.cos(angle) * 0.95, Math.sin(angle) * 0.95);
        await this.wait(32);
      }
      this.home();
      await this.wait(300);
    },
    /** Half-closed lids and a slow look from side to side, then one raised eye: hard to please. */
    judge: async () => {
      this.lids(0.4, 0.14);
      this.gaze(-0.9, 0.08);
      await this.wait(900);
      for (let i = 0; i <= 20; i++) {
        this.gaze(-0.9 + (1.8 * i) / 20, 0.08);
        await this.wait(55);
      }
      await this.wait(450);
      this.set("lt", 0, 1);
      this.set("lb", 0, 1);
      this.set("sy", 1.1, 1);
      await this.wait(750);
      this.set("sy", 1, 1);
      this.lids(0, 0);
      this.home();
      await this.wait(300);
    },
    /** Big pupils, smiling lids, two hops and stars. */
    delight: async () => {
      this.set("pr", 1.5);
      this.set("gl", 1.7);
      this.lids(0, 0.2);
      this.sparkle();
      this.kick("jy", -4.5);
      await this.wait(330);
      this.kick("jy", -3.5);
      this.sparkle();
      await this.wait(700);
      this.set("pr", 1);
      this.set("gl", 1);
      this.lids(0, 0);
      await this.wait(250);
    },
    /** A shy look down, then huge shining pupils raised to the person, a slow blink and a little hop: please? */
    plead: async () => {
      this.noBlink = true;
      this.gaze(0.1, 0.6);
      this.lids(0.12, 0);
      await this.wait(420);
      this.lids(0, 0);
      // Round eyes, raised to the person and turned a little towards each other.
      this.look(0.14, -0.22, 0);
      this.look(-0.14, -0.22, 1);
      this.set("pr", 1.85);
      this.set("sx", 1.04);
      this.set("sy", 1.07);
      // The glints swell and shimmer, as if the eyes were wet with hope.
      for (let i = 0; i < 14; i++) {
        this.set("gl", i % 2 ? 1.55 : 2.05);
        // One slow blink of its own: the usual ones are held back meanwhile.
        if (i === 6) {
          this.set("lt", 0.5);
          this.set("lb", 0.44);
        }
        if (i === 7) this.lids(0, 0);
        if (i === 9) this.kick("jy", -1.8);
        await this.wait(170);
      }
      this.noBlink = false;
      this.set("pr", 1);
      this.set("sx", 1);
      this.set("sy", 1);
      this.set("gl", 1);
      this.home();
      await this.wait(300);
    },
    /** Wide eyes on the person, impatient little hops, a look down at what is waited for: go on! */
    eager: async () => {
      this.gaze(0, -0.05);
      this.set("pr", 1.35);
      this.set("gl", 1.4);
      await this.wait(350);
      for (let i = 0; i < 2; i++) {
        this.kick("jy", -2.6);
        await this.wait(230);
      }
      this.gaze(0, 0.85);
      await this.wait(550);
      this.gaze(0, -0.05);
      this.kick("jy", -3.4);
      await this.wait(500);
      this.set("pr", 1);
      this.set("gl", 1);
      this.home();
      await this.wait(250);
    },
    /** One of two shut eyes opens a little, looks down, then at the person, and shuts at once: caught. */
    peek: async () => {
      // A blink would put the lids back down.
      this.noBlink = true;
      this.lids(...SHUT);
      this.set("jy", DUCKED);
      this.gaze(0, 0.6);
      await this.wait(200);
      this.set("lt", 0.24, 1);
      this.set("lb", 0, 1);
      this.set("jy", 0.12, 1);
      await this.wait(650);
      this.gaze(0, -0.05);
      await this.wait(380);
      this.lids(...SHUT);
      this.set("jy", DUCKED);
      await this.wait(350);
      this.noBlink = false;
      this.restLids();
      this.home();
      await this.wait(300);
    },
    /** The right eye closes, the left one smiles. */
    wink: async () => {
      this.noBlink = true;
      this.set("lt", 0.5, 1);
      this.set("lb", 0.44, 1);
      this.set("lb", 0.18, 0);
      this.kick("jy", -1.5, 0);
      this.sparkle(1);
      await this.wait(430);
      this.lids(0, 0);
      await this.wait(250);
      this.noBlink = false;
    },
    /** Each eye looks at the other. */
    cross: async () => {
      this.look(0.9, 0.05, 0);
      this.look(-0.9, 0.05, 1);
      await this.wait(850);
      await this.blink();
      this.home();
      await this.wait(250);
    },
    /** The lids fall in steps, the eyes sleep, then wake with a start. */
    doze: async () => {
      this.noBlink = true;
      this.gaze(0.1, 0.5);
      for (const top of [0.25, 0.18, 0.42, 0.34, 0.55]) {
        this.set("lt", top);
        await this.wait(420);
      }
      this.set("lt", 0.58);
      this.set("lb", 0.34);
      this.set("jy", 0.07);
      await this.wait(1100);
      this.noBlink = false;
      this.set("jy", 0);
      await this.moods.startle();
    },
    /** Six bounces in time, looking from one side to the other. */
    beat: async () => {
      for (let i = 0; i < 6; i++) {
        this.kick("jy", 2.6);
        this.set("sy", 0.9);
        this.set("sx", 1.06);
        this.gaze(i % 2 ? 0.35 : -0.35, 0.25);
        await this.wait(130);
        this.set("sy", 1);
        this.set("sx", 1);
        await this.wait(250);
      }
      this.home();
      await this.wait(250);
    },
  };
}
