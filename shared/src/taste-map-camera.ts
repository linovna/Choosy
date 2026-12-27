// The app moves the view beside its own code, for it to follow the finger whatever else is going on: "worklet" says which functions go there.

/** What part of the map of tastes is seen: a point at `p` on the whole map is at `p * zoom + x` on the screen, in pixels. */
export interface Camera {
  zoom: number;
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
  /** How close one can come. */
  closest: number;
  /** Where there is something to see, in shares of the size. On a screen much higher than the crowd, one would get lost above or under it. */
  land?: { left: number; right: number; top: number; bottom: number };
}

export const WHOLE: Camera = { zoom: 1, x: 0, y: 0 };

function clamp(value: number, low: number, high: number): number {
  "worklet";
  return Math.min(high, Math.max(low, value));
}

/** How far past the land the middle of the view can go, for what comes over a part of the screen. */
const PAST = 0.2;

/** Along one side, from where to where a view this close can be. `from`, `to`: where the land is. */
export function room(zoom: number, side: number, from = 0, to = 1): [low: number, high: number] {
  "worklet";
  const low = Math.max(side * (1 - zoom), side * (0.5 - PAST - to * zoom));
  const high = Math.min(0, side * (0.5 + PAST - from * zoom));
  return low <= high ? [low, high] : [side * (1 - zoom), 0];
}

/** The nearest view that stays on the map. */
export function within({ zoom, x, y }: Camera, { width, height, closest, land }: Size): Camera {
  "worklet";
  const kept = clamp(zoom, 1, closest);
  const [across, down] = land ? [room(kept, width, land.left, land.right), room(kept, height, land.top, land.bottom)] : [room(kept, width), room(kept, height)];
  return { zoom: kept, x: clamp(x, ...across), y: clamp(y, ...down) };
}

/** Closer or further, around a point of the screen that does not move. */
export function zoomed(camera: Camera, by: number, around: { x: number; y: number }, size: Size): Camera {
  "worklet";
  const zoom = clamp(camera.zoom * by, 1, size.closest);
  const kept = zoom / camera.zoom;
  return within({ zoom, x: around.x - (around.x - camera.x) * kept, y: around.y - (around.y - camera.y) * kept }, size);
}

export function moved(camera: Camera, dx: number, dy: number, size: Size): Camera {
  "worklet";
  return within({ ...camera, x: camera.x + dx, y: camera.y + dy }, size);
}

/** A place of the map in the middle, `place` in shares of its size. */
export function centred(place: { left: number; top: number }, zoom: number, size: Size): Camera {
  "worklet";
  return within({ zoom, x: size.width * (0.5 - place.left * zoom), y: size.height * (0.5 - place.top * zoom) }, size);
}

/** One picture closer to where the view is going. Both ends keep a point still, so all the pictures between do. */
export function nearer(from: Camera, to: Camera, part: number): Camera {
  const step = (a: number, b: number) => a + (b - a) * part;
  const next = { zoom: step(from.zoom, to.zoom), x: step(from.x, to.x), y: step(from.y, to.y) };
  const isThere = Math.abs(next.x - to.x) < 0.3 && Math.abs(next.y - to.y) < 0.3 && Math.abs(next.zoom - to.zoom) < 0.002;
  return isThere ? to : next;
}
