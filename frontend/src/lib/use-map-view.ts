import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { reducedMotion } from "@/lib/motion";
import { moved, nearer, WHOLE, zoomed, type Camera } from "@/lib/taste-map-camera";

/** In milliseconds, how long the view takes to do two thirds of the way. */
const GLIDE = 90;
/** In pixels: below, a press is a click on someone. */
const STILL = 5;

/** In pixels, what a map has to fill. */
export function useSize(box: { current: HTMLElement | null }) {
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
export function useGlide(show: (camera: Camera) => void) {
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
  return { look, target, camera };
}

/** The wheel zooms, unless it is scrolling the page: at the start of the map going down, or already on its way. */
export function useWheel(box: { current: HTMLElement | null }, target: { current: Camera }, zoom: (by: number, around: { x: number; y: number }) => void) {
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
export function useHand(target: { current: Camera }, look: (to: Camera, atOnce?: boolean) => void, size: { width: number; height: number }) {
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
