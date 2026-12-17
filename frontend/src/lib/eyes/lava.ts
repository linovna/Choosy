import { drawPupil, PUPIL_PARTS, R, set, short, times, TURN, type Eye, type EyeSkin } from "@/lib/eyes/draw";
import type { Look } from "@/lib/mascot";

/** A drop of wax. Hot, it goes up; cold, it comes down. `loose`: thrown by a shake, how much of it is left until it melts away. */
type Drop = { x: number; y: number; vx: number; vy: number; r: number; heat: number; loose?: number };
type Point = [x: number, y: number];

/** The grid on which the wax is measured: so many points a side, so far from each other. */
const SIDE = 34;
const CELL = 2.6;
const ORIGIN = (-(SIDE - 1) * CELL) / 2;
const field = new Float32Array(SIDE * SIDE);

/** For each way the wax fills the four corners of a cell, the sides that its edge enters and leaves by, the wax on one hand. */
type Side = "top" | "right" | "bottom" | "left";
const CROSSINGS: Record<number, [from: Side, to: Side][]> = {
  1: [["left", "bottom"]], 2: [["bottom", "right"]], 3: [["left", "right"]], 4: [["right", "top"]], 5: [["left", "top"], ["right", "bottom"]],
  6: [["bottom", "top"]], 7: [["left", "top"]], 8: [["top", "left"]], 9: [["top", "bottom"]], 10: [["top", "right"], ["bottom", "left"]],
  11: [["top", "right"]], 12: [["right", "left"]], 13: [["right", "bottom"]], 14: [["bottom", "left"]],
};

/** The outline of what is above 1 in the field ("marching squares"): drops that touch melt into each other. */
function outline() {
  const at = (a: number, b: number) => (a <= 0 || b <= 0 || a >= SIDE - 1 || b >= SIDE - 1 ? 0 : field[b * SIDE + a]!);
  /** Where the edge crosses a side of the grid, and the number of that side. */
  const crossing = (a: number, b: number, isDown: boolean): [key: number, point: Point] => {
    const from = at(a, b);
    const share = (1 - from) / ((isDown ? at(a, b + 1) : at(a + 1, b)) - from);
    return [(b * SIDE + a) * 2 + Number(isDown), [ORIGIN + (a + (isDown ? 0 : share)) * CELL, ORIGIN + (b + (isDown ? share : 0)) * CELL]];
  };
  const next = new Map<number, { point: Point; to: number }>();
  for (let b = 0; b < SIDE - 1; b++)
    for (let a = 0; a < SIDE - 1; a++) {
      const corners = (at(a, b) > 1 ? 8 : 0) | (at(a + 1, b) > 1 ? 4 : 0) | (at(a + 1, b + 1) > 1 ? 2 : 0) | (at(a, b + 1) > 1 ? 1 : 0);
      const side = (name: Side) => crossing(name === "right" ? a + 1 : a, name === "bottom" ? b + 1 : b, name === "left" || name === "right");
      for (const [from, to] of CROSSINGS[corners] ?? []) {
        const [key, point] = side(from);
        next.set(key, { point, to: side(to)[0] });
      }
    }

  let d = "";
  for (const [start] of next) {
    const line: Point[] = [];
    for (let key = start, step = next.get(key); step; key = step.to, step = next.get(key)) {
      line.push(step.point);
      next.delete(key);
    }
    if (line.length < 4) continue;
    const middle = ([ax, ay]: Point, [bx, by]: Point) => `${short((ax + bx) / 2)} ${short((ay + by) / 2)}`;
    d += `M${middle(line.at(-1)!, line[0]!)}${line.map((p, i) => `Q${short(p[0])} ${short(p[1])} ${middle(p, line[(i + 1) % line.length]!)}`).join("")}Z`;
  }
  return d || "M0 0";
}

const FIRST: [x: number, y: number, r: number, heat: number][] = [
  [-22, -6, 7.2, 1], [-27, 12, 4.6, 1], [-8, 20, 7.6, 0.6], [14, 22, 6.2, 0.8], [25, 8, 4.4, 1], [4, -27, 6, 0], [-12, -24, 4.4, 0.2],
];

/** A lava lamp, with wax that flows: drops melt together and go round the pupil, and everything is shaken when the eyes jump or turn. */
export const lava: EyeSkin = {
  body: (id) =>
    `<defs><linearGradient id="${id}wax" gradientUnits="userSpaceOnUse" x2="0" y1="-40" y2="40"><stop offset="0" stop-color="#ff5fa8"/><stop offset="1" stop-color="#ff9440"/></linearGradient>` +
    `<linearGradient id="${id}glass" x2="0" y2="1"><stop offset="0" stop-color="#4b0d95"/><stop offset="1" stop-color="#8d1aa6"/></linearGradient></defs>` +
    `<circle r="${R}" fill="url(#${id}glass)"/><path data-k="wax" fill="url(#${id}wax)"/>${PUPIL_PARTS}`,
  animate(find, eye) {
    const lamp = new Lamp(eye);
    return (look) => {
      lamp.move(look);
      lamp.measure(look);
      set(find("wax"), { d: outline() });
      drawPupil(find, look);
      return lamp.isStirred ? "full" : "steady";
    };
  },
};

class Lamp {
  private drops: Drop[];
  /** How the wax at the top and at the bottom leans, and how fast. */
  private tilt = 0;
  private spin = 0;
  /** How much the two pools have given away, and how high their waves are. */
  private low = 0;
  private surge = 0;
  private isShaken = false;

  constructor(private readonly eye: Eye) {
    this.drops = FIRST.map(([x, y, r, heat]) => ({ x: eye ? -x : x, y, vx: 0, vy: 0, r, heat }));
  }

  move(look: Look) {
    const { dt, mood, since, pushX, pushY } = look;
    if (mood === "startle" && since < 0.1) {
      if (!this.isShaken) this.shake();
      this.isShaken = true;
    } else if (since > 0.3) this.isShaken = false;

    const calm = mood === "startle" ? since : 9;
    this.surge *= Math.exp(-dt * 1.1);
    if (calm > 1.6) this.low *= Math.exp(-dt * 0.9);
    this.spin += pushX * 0.012;
    for (const drop of this.drops) {
      drop.vx += pushX * 0.8;
      drop.vy += pushY * 1.1;
    }
    const steps = Math.ceil(dt / 0.012);
    for (let i = 0; i < steps; i++) this.flow(look, dt / steps, Math.max(0, 1 - calm / 1.5));
    // Loose wax goes back to the nearest pool, which fills again.
    if (calm > 1.4)
      for (const drop of this.drops)
        if (drop.loose !== undefined) {
          drop.vy += (drop.heat > 0.5 ? 60 : -60) * dt;
          if (Math.abs(drop.y) > 24 || calm > 5) drop.loose -= dt * 0.9;
        }
    this.drops = this.drops.filter((drop) => drop.loose === undefined || drop.loose > 0.05);
  }

  /** Until the wax that was thrown has melted away. */
  get isStirred() {
    return this.drops.some((drop) => drop.loose !== undefined);
  }

  /** Throws every drop somewhere, and some more wax out of the two pools. */
  private shake() {
    this.low = 0.55;
    this.surge = 0.5;
    this.drops = this.drops.filter((drop) => drop.loose === undefined);
    for (const drop of this.drops) {
      const angle = Math.random() * TURN;
      drop.vx += Math.cos(angle) * 85;
      drop.vy += Math.sin(angle) * 85;
    }
    for (let i = 0; i < 6; i++) {
      const isFromBelow = i < 4;
      const speed = 80 + Math.random() * 70;
      this.drops.push({
        x: isFromBelow ? -24 + i * 16 : -12 + (i - 4) * 24,
        y: isFromBelow ? 33 : -35,
        vx: Math.sin((Math.random() - 0.5) * 1.1) * 120,
        vy: isFromBelow ? -speed : speed,
        r: isFromBelow ? 5 + Math.random() * 2 : 4 + Math.random() * 1.6,
        heat: isFromBelow ? 0.75 : 0.25,
        loose: 1,
      });
    }
  }

  /** One small step of every drop. `wild`: how much the shake still stirs them, from 1 to 0. */
  private flow({ x: px, y: py, r: pupil, t }: Look, dt: number, wild: number) {
    this.spin += (-38 * this.tilt - 2.6 * this.spin) * dt;
    this.tilt += this.spin * dt;
    for (const drop of this.drops) {
      const { x, y, r } = drop;
      // Heated at the bottom, cooled at the top.
      const heat = y > 22 ? 1 : y < -22 ? -0.15 : drop.heat;
      drop.heat += (heat - drop.heat) * dt * (0.25 + 1.1 / r);
      let fx = -drop.vx * (1.7 + wild * 0.6) + Math.sin(t * 0.5 + r * 3) * 2.2 + (Math.sin(y * 0.13 + t * 5 + r * 4) * 110 - x * 4) * wild;
      let fy = -drop.vy * 1.7 - (drop.heat - 0.5) * 34 * (1 - wild) + (Math.cos(x * 0.12 - t * 4.3 + r * 3) * 110 - y * 8) * wild;
      // Out of the pupil, and inside the glass.
      const gap = Math.hypot(x - px, y - py) || 1;
      const inside = Math.max(0, pupil + r + 2.5 - gap) * 42;
      const far = Math.hypot(x, y) || 1;
      const outside = Math.max(0, far - R + r * 0.7) * 60;
      fx += ((x - px) / gap) * inside - (x / far) * outside;
      fy += ((y - py) / gap) * inside - (y / far) * outside;
      drop.vx += fx * dt;
      drop.vy += fy * dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
    }
  }

  /** How much wax there is at each point of the grid: the two pools and the drops, pushed away around the pupil. */
  measure({ x: px, y: py, r: pupil, t }: Look) {
    const { eye } = this;
    const drops = this.drops.map(({ x, y, r, loose = 1 }) => ({ x, y, size: r * r * loose }));
    const below = times(SIDE, (b) => 2 ** ((ORIGIN + b * CELL - 30 - this.low * 4) / 4.2));
    const above = times(SIDE, (b) => 2 ** ((-ORIGIN - b * CELL - 35.5 - this.low * 1.5) / 3.4));
    for (let a = 0; a < SIDE; a++) {
      const x = ORIGIN + a * CELL;
      const wave = x * this.tilt + 1.6 * Math.sin(x * 0.12 + t * 0.7 + eye * 2) + this.surge * 8 * Math.sin(x * 0.15 + t * 7 + eye);
      const [up, down] = [2 ** (-wave / 4.2), 2 ** ((wave * 0.6) / 3.4)];
      for (let b = 0; b < SIDE; b++) {
        const y = ORIGIN + b * CELL;
        field[b * SIDE + a] = 0;
        // Beyond the glass.
        if (Math.hypot(x, y) > R + 2 * CELL) continue;
        let wax = below[b]! * up + above[b]! * down;
        for (const drop of drops) {
          const near = drop.size / ((x - drop.x) ** 2 + (y - drop.y) ** 2 + 0.5);
          // Further away, a drop adds nothing that shows.
          if (near > 0.04) wax += near ** 1.8;
        }
        field[b * SIDE + a] = wax - 1.1 * Math.exp(-Math.max(0, Math.hypot(x - px, y - py) - pupil) / 2.2);
      }
    }
  }
}
