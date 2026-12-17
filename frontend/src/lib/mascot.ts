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
 * For eyes that follow it everywhere: the two bottom corners of the screen, where the pointer is too far to be followed, and
 * the ring around them where the gaze leaves it little by little. Distances from the corner, in shares of both sides.
 */
const CORNER = 0.2;
const CORNER_FADE = 0.15;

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

/** One step of a damped spring. Returns whether it still moves by more than `near`, the distance nobody sees. */
export function stepSpring(spring: Spring, stiffness: number, damping: number, dt: number, near = 0.0005): boolean {
  spring.speed += (stiffness * (spring.target - spring.value) - damping * spring.speed) * dt;
  spring.value += spring.speed * dt;
  if (Math.abs(spring.target - spring.value) > near || Math.abs(spring.speed) > near * 10) return true;
  spring.value = spring.target;
  spring.speed = 0;
  return false;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * The reflection at the bottom of an eye: what lies between its rim and a flatter curve, `depth` below the middle. Never
 * beyond the rim, so it needs no clip of its own.
 */
const reflection = (r: number, depth: number, length = (value: number) => String(+value.toFixed(4))) => {
  const [rim, curve] = [length(r), length(Math.min(r, depth))];
  return `M-${rim} 0A${rim} ${rim} 0 0 0 ${rim} 0A${rim} ${curve} 0 0 1 -${rim} 0Z`;
};

/** The white reflection at the top left, for an eye of radius 1: a comma along the rim, and its dot. */
export const SHINE = { stroke: "M-.81-.2175A.8375.8375 0 0 1-.3-.7825", width: 0.085, dot: { cx: -0.115, cy: -0.83, r: 0.0425 } };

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
    /** The light stays below while the eye turns: the reflection slides a little against the gaze. */
    reflection: { tilt: (-gx * reach * 36) / r, shade: r * 0.75 + gy * reach * 0.16, deep: r * 0.9125 + gy * reach * 0.16 },
    pupil: { cx: gx * reach, cy: gy * reach, r: pupil },
    glint: { cx: gx * reach - pupil * 0.36 - gx * pupil * 0.08, cy: gy * reach - pupil * 0.36 - gy * pupil * 0.08, r: pupil * 0.3 * glint },
    spark: { cx: gx * reach + pupil * 0.4, cy: gy * reach + pupil * 0.3, r: pupil * 0.12 * glint },
  };
}

/** The pose of an eye that looks at `gaze` and does nothing else. */
export function restPose(r: number, gaze: Gaze = REST) {
  const values = Object.fromEntries(CHANNELS.map((c) => [c, SPRINGS[c][2]])) as Record<Channel, number>;
  const { reflection: light, ...rest } = pose(r, { ...values, gx: gaze[0], gy: gaze[1] });
  return { ...rest, reflection: { transform: `rotate(${+light.tilt.toFixed(4)})`, shade: reflection(r, light.shade), deep: reflection(r, light.deep) } };
}

/** What a skin has to draw in one eye (`lib/eyes`): the pupil, in the units of the drawing, and what the eyes live. */
export type Look = {
  x: number;
  y: number;
  r: number;
  /** Size of the glint, 1 at rest. */
  glint: number;
  /** Opacity of the pupil. */
  seen: number;
  /** Seconds since the eyes are there, and since the last drawing. */
  t: number;
  dt: number;
  /** The last mood, and how many seconds ago it started. */
  mood: Mood | null;
  since: number;
  /** What the eye has just gone through, sideways and up and down, for what is loose inside. */
  pushX: number;
  pushY: number;
};

/** The SVG nodes of one eye, and the centre they are drawn around. */
export type EyeParts = {
  cx: number;
  cy: number;
  group: SVGGElement;
  lid: SVGRectElement;
} & (ClassicParts | SkinParts);

type SkinParts = {
  /** Draws what is inside the eye, instead of the parts of the classic one. Returns the pace at which it goes on by itself. */
  paint: (look: Look) => Exclude<Pace, "still">;
  /** The lids move by steps of this size. */
  grain?: number;
};

type ClassicParts = {
  paint?: undefined;
  /** The two tones of the reflection at the bottom, and what turns them. */
  reflection: SVGGElement;
  shade: SVGPathElement;
  deep: SVGPathElement;
  pupil: SVGCircleElement;
  glint: SVGCircleElement;
  spark: SVGCircleElement;
};

export type MascotOptions = {
  /** Follow the pointer on the whole screen but its two bottom corners, not only within `NEAR`. */
  everywhere?: boolean;
  radius: number;
  /** The lowest they look, from 0, level, to 1: for eyes half hidden behind an edge, which would hide their pupils. */
  lowest?: number;
  rest?: Gaze;
  /** Where the stars of a delighted mood are added. */
  stars?: SVGGElement | null;
  /** Called when the eyes are startled, for what stands around them. */
  onStartle?: () => void;
  /** Draws the resting pose and never moves: "reduce motion". */
  still?: boolean;
};

const STAR = "M0-1Q.14-.14 1 0Q.14.14 0 1Q-.14.14-1 0Q-.14-.14 0-1Z";
/** How long a star lasts, in seconds, and when it is at its largest, as a share of it. */
const STAR_LIFE = 0.85;
const STAR_PEAK = 0.35;
const SVG = "http://www.w3.org/2000/svg";
const CANCELLED = Symbol("cancelled");
const OPEN: [top: number, bottom: number] = [0, 0];
const SHUT: [top: number, bottom: number] = [0.5, 0.44];
/** Eyes kept shut go down, in radii: the two lines lie on what the eyes stand on. */
const DUCKED = 0.82;
type Which = 0 | 1 | undefined;

/**
 * The least time between two drawings, in ms: sixty a second at most. A faster screen would only make the same movement
 * cost two or four times more.
 */
const FRAME_MS = 11;
/** The same for the breath and the drift of the gaze alone: too slow to need more than ten a second. */
const SLOW_MS = 100;
/** And for a skin that never stops, such as a record that turns: thirty a second are enough. */
const STEADY_MS = 32;
/** The fastest an eye pushes what is loose inside, in units a second. */
const SHOVE = 400;
/** The longest step of a spring, in seconds: longer ones would make it unstable. */
const STEP = 0.0085;
/**
 * Below this radius on screen, in pixels, the breath and the drift of the gaze move by less than half a pixel, as in the
 * logo: nobody sees them, and they would keep the processor busy for as long as the page is open.
 */
const SMALL = 16;
/** A move smaller than this, in pixels of the screen, is not drawn. */
const UNSEEN = 0.1;

/** Writes an attribute only when it changes: each write makes the browser lay out and paint the drawing. */
const written = new WeakMap<Element, Record<string, string>>();
export function write(node: Element, name: string, value: string) {
  let known = written.get(node);
  if (!known) written.set(node, (known = {}));
  if (known[name] === value) return;
  known[name] = value;
  node.setAttribute(name, value);
}
/** Rounds to a multiple of `grain`, and to what can be written shortly. */
const round = (value: number, grain: number) => String(+(Math.round(value / grain) * grain).toFixed(4));

/** How much the eyes move: not at all, by what can be drawn slowly, steadily as in a skin, or by what needs every frame. */
export type Pace = "still" | "slow" | "steady" | "full";

// One animation loop for every mascot on the page; it stops when all of them are at rest, and slows down when they only
// breathe or drift.
const moving = new Set<Mascot>();
let frame = 0;
let slow: ReturnType<typeof setTimeout> | undefined;
/** The frame asked for belongs to the slow pace. */
let resumed = false;
let last = 0;
function loop(now: number) {
  if (now - last < FRAME_MS) {
    frame = requestAnimationFrame(loop);
    return;
  }
  // Long enough for the slow pace; after a pause of the page, the eyes go on from where they were.
  const dt = clamp((now - last) / 1000, 0.001, 0.15);
  last = now;
  frame = 0;
  resumed = false;
  let full = false;
  let steady = false;
  for (const mascot of moving) {
    const pace = mascot.step(dt);
    if (pace === "full") full = true;
    else if (pace === "steady") steady = true;
    else if (pace === "still") moving.delete(mascot);
  }
  if (full) frame = requestAnimationFrame(loop);
  else if (moving.size) slow = setTimeout(resume, steady ? STEADY_MS - FRAME_MS : SLOW_MS);
}
function resume() {
  slow = undefined;
  resumed = true;
  frame ||= requestAnimationFrame(loop);
}
/** At full speed, even when the loop was slow. */
function start() {
  if (frame && !resumed) return;
  resumed = false;
  cancelAnimationFrame(frame);
  clearTimeout(slow);
  slow = undefined;
  // What is asked now starts now: the time already waited is not part of it.
  last = performance.now() - 1000 / 60;
  frame = requestAnimationFrame(loop);
}
/** At the slow pace, unless something faster is going on. */
function startSlowly() {
  if (frame || slow !== undefined) return;
  last = performance.now();
  slow = setTimeout(resume, SLOW_MS);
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
  /** Pixels of the screen for one unit of the drawing. Until it is known, as large as the eyes ever are. */
  private scale = 5;
  /** Only the drift of the gaze is moving the springs. */
  private drifting = true;
  private poked?: Mood;
  private readonly born = performance.now();
  private mood: Mood | null = null;
  private moodAt = -Infinity;
  /** The stars of a delight in the air. Below 0, its age is the time before it shows. */
  private stars: { node: SVGPathElement; cx: number; cy: number; size: number; age: number }[] = [];
  /** What the skin of each eye needs. */
  private readonly paces: Pace[] = [];
  /** Where each eye was, and how fast it went, at the last drawing of its skin. */
  private readonly carried = [0, 1].map(() => ({ x: 0, y: 0, speedX: 0, speedY: 0, isSet: false }));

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
    if (this.behindWindow) return this.idleSoon();
    this.generation++;
    this.reset();
    this.busy = true;
    this.asked = asked;
    this.mood = mood;
    this.moodAt = performance.now();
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
    if (this.breathes) this.wakeSlowly();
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
    const matrix = this.eyes[0]?.parts.group.ownerSVGElement?.getScreenCTM?.();
    if (!matrix) return;
    const scale = Math.hypot(matrix.a, matrix.b) || 1;
    const offsets = this.eyes.map(
      ({ parts: { cx, cy } }) =>
        [(clientX - (matrix.a * cx + matrix.c * cy + matrix.e)) / scale, (clientY - (matrix.b * cx + matrix.d * cy + matrix.f)) / scale] as const,
    );
    const nearest = Math.min(...offsets.map(([dx, dy]) => Math.hypot(dx, dy))) * scale;
    const fromSide = Math.min(clientX, window.innerWidth - clientX) / window.innerWidth;
    const fromCorner = Math.hypot(fromSide, 1 - clientY / window.innerHeight);
    const share = Math.min(1, this.options.everywhere ? (fromCorner - CORNER) / CORNER_FADE : (NEAR - nearest) / FADE);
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
    offsets.forEach(([dx, dy], i) => {
      const distance = Math.hypot(dx, dy) || 1;
      const pull = Math.min(1, (distance / (distance + r * 1.6)) * 1.25) / distance;
      this.look(restX + (dx * pull - restX) * share, restY + (dy * pull - restY) * share, i as Which);
    });
  }

  /** Whether the eyes are in sight, and their radius on screen. Out of sight, they stop drawing: their moods cost nothing. */
  show(seen: boolean, radius: number) {
    this.seen = seen;
    this.small = radius < SMALL;
    if (radius > 0) this.scale = radius / this.options.radius;
    if (seen) this.wake();
    else {
      moving.delete(this);
      this.clearStars();
    }
  }

  /** Stops everything: to call when the eyes leave the page. */
  destroy() {
    this.generation++;
    this.life = null;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    this.clearStars();
    moving.delete(this);
    if (!moving.size) {
      clearTimeout(slow);
      slow = undefined;
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  /** Blurred behind a window: hardly seen, and each move would make the browser paint the blur again. */
  private get behindWindow() {
    return Boolean(this.eyes[0]?.parts.group.closest("[data-page-blur]"));
  }

  get breathes() {
    return Boolean(this.life?.ambient) && !this.small;
  }

  /** Advances the springs and redraws. Returns the pace the next drawing needs. */
  step(dt: number): Pace {
    if (this.behindWindow) return "still";
    let active = false;
    const near = UNSEEN / (this.options.radius * this.scale);
    const steps = Math.ceil(dt / STEP);
    for (const { springs } of this.eyes)
      for (const c of CHANNELS)
        for (let n = 0; n < steps; n++) if (stepSpring(springs[c], SPRINGS[c][0], SPRINGS[c][1], dt / steps, near)) active = true;
    this.draw(dt);
    this.twinkle(dt);
    if ((active && !this.drifting) || this.stars.length || this.paces.includes("full")) return "full";
    this.drifting = true;
    if (this.breathes && this.paces.includes("steady")) return "steady";
    return active || this.breathes ? "slow" : "still";
  }

  private draw(dt = 0) {
    const r = this.options.radius;
    const seconds = this.breathes ? performance.now() / 1000 : null;
    const length = (value: number) => round(value, Math.max(0.01, UNSEEN / this.scale));
    const ratio = (value: number) => round(value, Math.max(0.001, UNSEEN / (r * this.scale)));
    this.eyes.forEach(({ parts, springs }, i) => {
      const values = Object.fromEntries(CHANNELS.map((c) => [c, springs[c].value])) as Record<Channel, number>;
      // Each eye breathes and twinkles a little out of step with the other.
      const breath = seconds === null ? 1 : 1 + 0.012 * Math.sin(seconds * 1.7 + i * 1.3);
      if (seconds !== null) values.gl *= 1 + 0.1 * Math.sin(seconds * 5 + i * 3.9);
      const p = pose(r, values);
      write(parts.group, "transform", `translate(${length(parts.cx + p.dx)} ${length(parts.cy + p.dy)}) scale(${ratio(p.sx * breath)} ${ratio(p.sy * breath)})`);
      if (parts.paint) {
        const step = parts.grain ?? 0.01;
        write(parts.lid, "y", round(p.lidY, step));
        write(parts.lid, "height", round(p.lidHeight, step));
        this.paces[i] = parts.paint(this.looked(i, p, values.gl, dt));
        return;
      }
      write(parts.lid, "y", length(p.lidY));
      write(parts.lid, "height", length(p.lidHeight));
      write(parts.reflection, "transform", `rotate(${round(p.reflection.tilt, 0.1)})`);
      write(parts.shade, "d", reflection(r, p.reflection.shade, length));
      write(parts.deep, "d", reflection(r, p.reflection.deep, length));
      for (const [node, circle, opacity] of [
        [parts.pupil, p.pupil, p.opacity],
        [parts.glint, p.glint, p.opacity],
        [parts.spark, p.spark, p.opacity * 0.75],
      ] as const) {
        write(node, "cx", length(circle.cx));
        write(node, "cy", length(circle.cy));
        write(node, "r", length(circle.r));
        write(node, "opacity", round(opacity, 0.01));
      }
    });
  }

  private looked(i: number, { dy, opacity, pupil }: ReturnType<typeof pose>, glint: number, dt: number): Look {
    const was = this.carried[i]!;
    const speed = (now: number, before: number) => (dt && was.isSet ? clamp((now - before) / dt, -SHOVE, SHOVE) : 0);
    const [speedX, speedY] = [speed(pupil.cx, was.x), speed(dy, was.y)];
    const push = { pushX: (was.speedX - speedX) / 2, pushY: (was.speedY - speedY) / 2 };
    this.carried[i] = { x: pupil.cx, y: dy, speedX, speedY, isSet: true };
    const now = performance.now();
    return {
      ...{ x: pupil.cx, y: pupil.cy, r: pupil.r, glint: Math.max(0, glint), seen: opacity },
      // Out of step with the other eye.
      t: (now - this.born) / 1000 + i * 3,
      // After a pause, a skin goes on from where it was.
      dt: Math.min(dt, 0.05),
      mood: this.mood,
      since: (now - this.moodAt) / 1000,
      ...push,
    };
  }

  private wake() {
    if (typeof requestAnimationFrame !== "function" || !this.seen || this.behindWindow) return;
    this.drifting = false;
    moving.add(this);
    start();
  }

  private wakeSlowly() {
    if (typeof requestAnimationFrame !== "function" || !this.seen || this.behindWindow) return;
    moving.add(this);
    startSlowly();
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
    this.set("gy", Math.min(y, this.options.lowest ?? 1), which);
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
        if (!this.busy && !this.following && !this.small) {
          const x = this.base[0] + (Math.random() - 0.5) * 0.09;
          const y = this.base[1] + (Math.random() - 0.5) * 0.07;
          for (const { springs } of this.eyes) {
            springs.gx.target = x;
            springs.gy.target = y;
          }
          this.wakeSlowly();
        }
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
      const node = document.createElementNS(SVG, "path");
      node.setAttribute("d", STAR);
      node.setAttribute("fill", Math.random() < 0.5 ? "var(--color-foreground)" : "var(--color-primary-text)");
      node.setAttribute("opacity", "0");
      layer.append(node);
      this.stars.push({ node, cx, cy, size: r * (0.14 + Math.random() * 0.2), age: -i * 0.07 });
    }
    this.wake();
  }

  /**
   * Each star turns as it grows, then fades. Drawn here like the eyes, not by an animation of the browser: some graphics cards then
   * enlarge a picture of the star made when it was a dot, and it looks like a blurred square.
   */
  private twinkle(dt: number) {
    this.stars = this.stars.filter((star) => {
      star.age += dt;
      if (star.age >= STAR_LIFE) {
        star.node.remove();
        return false;
      }
      const at = 1 - (1 - Math.max(0, star.age) / STAR_LIFE) ** 1.7;
      const shown = at < STAR_PEAK ? at / STAR_PEAK : (1 - at) / (1 - STAR_PEAK);
      const turn = (at - STAR_PEAK) * (at < STAR_PEAK ? 114 : 77);
      write(
        star.node,
        "transform",
        `translate(${round(star.cx, 0.01)} ${round(star.cy, 0.01)}) rotate(${round(turn, 0.1)}) scale(${round(star.size * shown * 1.15, 0.01)})`,
      );
      write(star.node, "opacity", round(shown, 0.01));
      return true;
    });
  }

  private clearStars() {
    for (const { node } of this.stars) node.remove();
    this.stars = [];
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
