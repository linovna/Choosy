import { LocateFixedIcon, MinusIcon, PlusIcon } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { Avatar, profilePath } from "@/components/avatar";
import { HowWord, TASTES_PATH } from "@/components/how-link";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import type { TasteMap } from "@/lib/api";
import { exact } from "@/lib/format";
import { reducedMotion } from "@/lib/motion";
import { useMe } from "@/lib/queries";
import { frame, readable, shapeOf, spotsOf, type Spot } from "@/lib/taste-map";
import { centred, CLOSEST, moved, nearer, WHOLE, zoomed, type Camera } from "@/lib/taste-map-camera";
import { prepare, type Draw } from "@/lib/taste-map-draw";

/** In milliseconds, how long the view takes to do two thirds of the way. */
const GLIDE = 90;
/** In pixels: below, a press is a click on someone. */
const STILL = 5;
const STEP = 1.8;

/** Everyone on a canvas, for there are thousands; what has a name is above, as text and links, and follows. */
export function TasteMapView({ map }: { map: TasteMap }) {
  const { data: user } = useMe();
  const { dots, landmarks, friends, me } = map;
  // The map with its buttons, which the wheel must not scroll past.
  const area = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = useSize(box);
  const { width, height } = size;
  const spots = useMemo(() => spotsOf(dots), [dots]);
  const { place } = useMemo(() => frame(me ? [...spots, me] : spots, width || 1, height || 1, width < 640 ? 20 : 40), [spots, me, width, height]);

  // Names follow the zoom by steps: choosing them for every picture would cost more than drawing it.
  const [closeness, setCloseness] = useState(1);
  const named = useMemo(() => {
    const closer = (spot: Spot) => {
      const { left, top } = place(spot);
      return { left: left * closeness, top: top * closeness };
    };
    return new Set(readable(landmarks, me ? [me, ...friends] : friends, closer, width, height).map((mark) => mark.name));
  }, [landmarks, friends, me, place, closeness, width, height]);

  const draw = useRef<Draw>(null);
  const show = useCallback(
    ({ zoom, x, y }: Camera) => {
      draw.current?.({ zoom, x, y });
      for (const pin of box.current?.querySelectorAll<HTMLElement>("[data-x]") ?? []) {
        const { left, top } = place(spotOf(pin));
        pin.style.transform = `translate(${left * width * zoom + x}px, ${top * height * zoom + y}px) translate(-50%, -50%)`;
      }
      // One finger scrolls the page as long as there is nothing to move.
      if (box.current) box.current.style.touchAction = zoom > 1 ? "none" : "pan-y";
      setCloseness(2 ** (Math.round(Math.log2(zoom) * 3) / 3));
    },
    [place, width, height],
  );
  const { look, target } = useGlide(show);

  useEffect(() => {
    if (!canvas.current || width === 0) return;
    draw.current = prepare(canvas.current, spots.map(place), width, height);
    look(WHOLE, true);
  }, [spots, place, width, height, look]);

  const zoom = (by: number, around = { x: width / 2, y: height / 2 }) => look(zoomed(target.current, by, around, size));
  const find = (spot: Spot) => look(centred(place(spot), Math.max(4, target.current.zoom), size));
  useWheel(area, target, zoom);
  const hand = useHand(target, look, size);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target !== box.current || event.ctrlKey || event.metaKey || event.altKey) return;
    const far = 80;
    const arrows: Record<string, [number, number]> = { ArrowLeft: [far, 0], ArrowRight: [-far, 0], ArrowUp: [0, far], ArrowDown: [0, -far] };
    if (event.key === "+" || event.key === "=") zoom(STEP);
    else if (event.key === "-") zoom(1 / STEP);
    else if (event.key === "0") look(WHOLE);
    else if (arrows[event.key] && target.current.zoom > 1) look(moved(target.current, ...arrows[event.key]!, size));
    else return;
    event.preventDefault();
  };

  return (
    <figure className="-mx-4 sm:mx-0">
      <div ref={area} className="relative">
        <div
          ref={box}
          role="group"
          tabIndex={0}
          aria-label="Map of tastes. Arrows move it, plus and minus zoom."
          style={{ aspectRatio: shapeOf(spots) }}
          className="relative max-h-[max(24rem,70dvh)] w-full cursor-grab touch-pan-y overflow-clip rounded-3xl select-none active:cursor-grabbing"
          onKeyDown={onKeyDown}
          onFocus={(event) => {
            // Reached with the keyboard, a friend may be out of sight.
            const friend = event.target.matches(":focus-visible") && event.target.closest<HTMLElement>("[data-x]");
            if (friend && target.current.zoom > 1) find(spotOf(friend));
          }}
          onDragStart={(event) => event.preventDefault()}
          onDoubleClick={(event) => {
            const { left, top } = event.currentTarget.getBoundingClientRect();
            zoom(STEP, { x: event.clientX - left, y: event.clientY - top });
          }}
          {...hand}
        >
          <canvas ref={canvas} className="absolute inset-0 size-full animate-in fade-in duration-1000" role="img" aria-label={`${exact(map.nb_people)} people, placed by taste`} />
          {landmarks.map((landmark) => (
            <span
              key={landmark.name}
              {...pin(landmark)}
              aria-hidden={!named.has(landmark.name)}
              className="pointer-events-none absolute top-0 left-0 will-change-transform max-w-32 text-center font-display text-xs leading-tight font-bold text-foreground transition-opacity duration-300 [text-shadow:0_0_6px_var(--color-page),0_0_3px_var(--color-page),0_0_2px_var(--color-page)] aria-hidden:opacity-0 sm:text-sm"
            >
              {landmark.name}
            </span>
          ))}
          <Friends friends={friends} />
          {me && user && (
            <div {...pin(me)} className="pointer-events-none absolute top-0 left-0 will-change-transform z-10" role="img" aria-label="You">
              <Avatar person={user} className="size-9 ring-3 ring-foreground" />
            </div>
          )}
        </div>
        <div className="absolute right-4 bottom-2 flex gap-2 sm:bottom-4 sm:flex-col">
          {me && <Control label="Find me" onClick={() => find(me)}><LocateFixedIcon aria-hidden /></Control>}
          <Control label="Zoom in" onClick={() => zoom(STEP)} disabled={closeness >= CLOSEST}><PlusIcon aria-hidden /></Control>
          <Control label="Zoom out" onClick={() => zoom(1 / STEP)} disabled={closeness <= 1}><MinusIcon aria-hidden /></Control>
        </div>
      </div>
      <figcaption className="mt-4 px-4 text-center text-sm text-muted-foreground sm:px-0">
        Each dot is someone. The closer two dots, <HowWord to={`${TASTES_PATH}#map`}>the closer their tastes</HowWord>.
      </figcaption>
    </figure>
  );
}

/** Apart, so that a zoom does not draw all these faces again. */
const Friends = memo(function Friends({ friends }: { friends: TasteMap["friends"] }) {
  return (
    <ul aria-label="Your friends on the map">
      {friends.map((friend) => (
        <li key={friend.user_id} {...pin(friend)} className="absolute top-0 left-0 will-change-transform hover:z-10">
          <Link
            to={profilePath(friend.username)}
            aria-label={friend.username}
            data-tip={friend.username}
            className="block rounded-full ring-2 ring-page transition-transform hover:scale-125"
          >
            <Avatar person={friend} className="size-6" />
          </Link>
        </li>
      ))}
    </ul>
  );
});

/** Where it is, for the view to move it without a new render. */
const pin = ({ x, y }: Spot) => ({ "data-x": x, "data-y": y });
const spotOf = ({ dataset }: HTMLElement): Spot => ({ x: Number(dataset.x), y: Number(dataset.y) });

function Control({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <Tooltip content={label} side="top">
      <Button variant="secondary" size="icon" aria-label={label} onClick={onClick} disabled={disabled} focusableWhenDisabled className="bg-elevated hover:bg-muted">
        {children}
      </Button>
    </Tooltip>
  );
}

function useSize(box: { current: HTMLElement | null }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, [box]);
  return size;
}

/** The view slides to where it is told to look, and nothing runs once it is there. */
function useGlide(show: (camera: Camera) => void) {
  const target = useRef(WHOLE);
  const camera = useRef(WHOLE);
  const running = useRef(0);
  const look = useCallback(
    (to: Camera, atOnce = false) => {
      target.current = to;
      if (atOnce || reducedMotion()) {
        cancelAnimationFrame(running.current);
        running.current = 0;
        camera.current = to;
        show(to);
        return;
      }
      if (running.current) return;
      let before = performance.now();
      const step = (now: number) => {
        camera.current = nearer(camera.current, target.current, 1 - Math.exp(-Math.max(0, now - before) / GLIDE));
        before = now;
        show(camera.current);
        running.current = camera.current === target.current ? 0 : requestAnimationFrame(step);
      };
      running.current = requestAnimationFrame(step);
    },
    [show],
  );
  useEffect(
    () => () => {
      cancelAnimationFrame(running.current);
      running.current = 0;
    },
    [show],
  );
  return { look, target };
}

/** The wheel zooms, unless it is scrolling the page: at the start of the map going down, or already on its way. */
function useWheel(box: { current: HTMLElement | null }, target: { current: Camera }, zoom: (by: number, around: { x: number; y: number }) => void) {
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    let scrolled = -Infinity;
    const onScroll = () => (scrolled = performance.now());
    const onWheel = (event: WheelEvent) => {
      const isPinch = event.ctrlKey;
      if (!isPinch && (performance.now() - scrolled < 200 || (event.deltaY > 0 && target.current.zoom === 1))) return;
      event.preventDefault();
      const { left, top } = element.getBoundingClientRect();
      const pixels = event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 30 : 1);
      zoom(Math.exp(-Math.max(-150, Math.min(150, pixels)) * (isPinch ? 0.01 : 0.003)), { x: event.clientX - left, y: event.clientY - top });
    };
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.removeEventListener("scroll", onScroll, { capture: true });
      element.removeEventListener("wheel", onWheel);
    };
  }, [box, target, zoom]);
}

/** One finger or the mouse moves the map, with a little way on when it lets go; two fingers zoom. */
function useHand(target: { current: Camera }, look: (to: Camera, atOnce?: boolean) => void, size: { width: number; height: number }) {
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ way: 0, isMoving: false, speed: { x: 0, y: 0 }, at: 0 });

  const middle = () => {
    const all = [...fingers.current.values()];
    const [a, b = a] = all;
    return { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2, gap: Math.hypot(a!.x - b!.x, a!.y - b!.y) };
  };
  const release = (event: PointerEvent<HTMLElement>) => {
    if (!fingers.current.delete(event.pointerId) || fingers.current.size > 0) return;
    const { isMoving, speed, at } = gesture.current;
    if (isMoving && event.timeStamp - at < 60) look(moved(target.current, speed.x * 160, speed.y * 160, size));
  };
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      if (fingers.current.size === 0) gesture.current = { way: 0, isMoving: false, speed: { x: 0, y: 0 }, at: event.timeStamp };
      if (fingers.current.size < 2) fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const finger = fingers.current.get(event.pointerId);
      if (!finger) return;
      const before = middle();
      const now = gesture.current;
      now.way += Math.hypot(event.clientX - finger.x, event.clientY - finger.y);
      fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (now.way < STILL) return;
      if (!now.isMoving) {
        now.isMoving = true;
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      const after = middle();
      const [dx, dy] = [after.x - before.x, after.y - before.y];
      let to = moved(target.current, dx, dy, size);
      if (before.gap > 0 && after.gap > 0) {
        const { left, top } = event.currentTarget.getBoundingClientRect();
        to = zoomed(to, after.gap / before.gap, { x: after.x - left, y: after.y - top }, size);
      }
      const passed = Math.max(1, event.timeStamp - now.at);
      now.speed = { x: 0.6 * now.speed.x + (0.4 * dx) / passed, y: 0.6 * now.speed.y + (0.4 * dy) / passed };
      now.at = event.timeStamp;
      // Under the finger, without delay.
      look(to, true);
    },
    onPointerUp: release,
    onPointerCancel: release,
    onClickCapture: (event: MouseEvent) => {
      // The end of a move that started on a friend does not open their profile. A key that opens it counts no click.
      if (!gesture.current.isMoving || event.detail === 0) return;
      event.preventDefault();
      event.stopPropagation();
      gesture.current.isMoving = false;
    },
  };
}
