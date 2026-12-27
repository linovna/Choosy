import { MinusIcon, PlusIcon, XIcon } from "lucide-react";
import { memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from "react";
import { Link } from "react-router";
import { Avatar } from "@/components/avatar";
import { PocketProfile } from "@/components/profile";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import type { FriendOnMap, TasteMap } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { exact, tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { profilePath } from "@choosy/shared/profile-path";
import { useMe } from "@choosy/shared/queries";
import { frame, nearest, readable, type Someone, type Spot } from "@choosy/shared/taste-map";
import { centred, moved, WHOLE, zoomed, type Camera } from "@choosy/shared/taste-map-camera";
import { inBackground } from "@/lib/background";
import { dotRadius, wheelOf, prepare, type Draw } from "@/lib/taste-map-draw";
import type { Pictures } from "@/lib/taste-map-pictures";
import { closestOf, dotsShown, useSquares } from "@choosy/shared/taste-squares";
import { placesOf } from "@choosy/shared/taste-terrain";
import { useGlide, useHand, useSize, useWheel } from "@/lib/use-map-view";

const STEP = 1.8;
/** Close enough for the dots to be seen, and pressed. */
const CLOSE = 2.2;
/** In pixels, how far from a dot a press still counts: a finger is wider than a pointer. */
const REACH = { mouse: 12, touch: 22 };

/** They do not depend on the size of the screen: they serve again in full screen, and when the window changes. */
const ready = new WeakMap<number[], Promise<Pictures>>();
function picturesOf(crowd: number[], canvas: Element) {
  const all = ready.get(crowd) ?? inBackground("tasteMap", crowd, wheelOf(canvas));
  ready.set(crowd, all);
  return all;
}

type Chosen = Spot & { person: NonNullable<Someone["person"]> };

interface TasteMapViewProps {
  map: TasteMap;
  /** Alone on the screen: nothing scrolls behind it. */
  full?: boolean;
  /** In a corner: the button that opens or closes the full screen. A small map has no room for the others. */
  corner: ReactNode;
  /** What is written over the top of the map. `show`: what a friend in it opens. */
  title?: (show: (friend: FriendOnMap) => void) => ReactNode;
}

/** Everyone on a canvas, for there are thousands, who come as one gets closer; what has a name is above, as text and links, and follows. */
export function TasteMapView({ map, full = false, corner, title }: TasteMapViewProps) {
  const { data: user } = useMe();
  const { landmarks, friends, me } = map;
  // The map with its buttons, which the wheel must not scroll past.
  const area = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width, height } = useSize(box);
  const size = useMemo(() => ({ width, height, closest: closestOf(map.levels) }), [width, height, map.levels]);
  const places = useMemo(() => placesOf(map.crowd), [map.crowd]);
  const framed = useMemo(() => frame(me ? [...places, me] : places, width || 1, height || 1, width < 640 ? 24 : full ? 80 : 40, width < 640 ? 120 : 60), [places, me, width, height, full]);
  const { squares, follow } = useSquares(map, framed, size);
  const { place, scale } = framed;

  const [pointed, setPointed] = useState<Someone | null>(null);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  // Names follow the zoom by steps: choosing them for every picture would cost more than drawing it.
  const [closeness, setCloseness] = useState(1);
  const isFar = dotsShown(closeness) < 0.5;
  const named = useMemo(() => {
    const closer = (spot: Spot) => {
      const { left, top } = place(spot);
      return { left: left * closeness, top: top * closeness };
    };
    return readable(landmarks, me ? [me, ...friends] : friends, closer, width, height);
  }, [landmarks, friends, me, place, closeness, width, height]);

  const draw = useRef<Draw>(null);
  const drawn = useRef(squares);
  const zoomLine = useRef<(zoom: number) => void>(null);
  const pinUp = useCallback(
    ({ zoom, x, y }: Camera) => {
      for (const pin of box.current?.querySelectorAll<HTMLElement>("[data-x]") ?? []) {
        const { left, top } = place(spotOf(pin));
        pin.style.transform = `translate(${left * width * zoom + x}px, ${top * height * zoom + y}px) translate(-50%, -50%)`;
      }
    },
    [place, width, height],
  );
  const show = useCallback(
    (camera: Camera) => {
      draw.current?.(camera, drawn.current);
      pinUp(camera);
      follow(camera);
      zoomLine.current?.(camera.zoom);
      // One finger scrolls the page as long as there is nothing to move. In full screen, there is no page.
      if (box.current) box.current.style.touchAction = full || camera.zoom > 1 ? "none" : "pan-y";
      setCloseness(2 ** (Math.round(Math.log2(camera.zoom) * 3) / 3));
    },
    [pinUp, follow, full],
  );
  const { look, target, camera } = useGlide(show);
  // What has just appeared is put in its place before it is seen.
  useLayoutEffect(() => pinUp(camera.current));

  const [pictures, setPictures] = useState<Pictures>();
  useEffect(() => {
    let isOld = false;
    if (canvas.current && map.crowd.length > 0) {
      // Where it cannot be painted, the names and the faces are still there.
      picturesOf(map.crowd, canvas.current).then((all) => !isOld && setPictures(all), () => undefined);
    }
    return () => {
      isOld = true;
    };
  }, [map.crowd]);

  const before = useRef({ width: 0, height: 0 });
  useEffect(() => {
    if (!canvas.current || width === 0) return;
    draw.current = pictures ? prepare(canvas.current, pictures, framed, width, height) : null;
    // The window changes its size: the same place stays in the middle.
    const { zoom, x, y } = target.current;
    const was = before.current;
    const middle = was.width > 0 ? { left: (was.width / 2 - x) / (zoom * was.width), top: (was.height / 2 - y) / (zoom * was.height) } : { left: 0.5, top: 0.5 };
    before.current = { width, height };
    look(centred(middle, zoom, size), true);
  }, [pictures, framed, width, height, size, look, target]);
  useEffect(() => {
    drawn.current = squares;
    draw.current?.(camera.current, squares);
  }, [squares, camera]);

  const zoom = (by: number, around = { x: width / 2, y: height / 2 }) => look(zoomed(target.current, by, around, size));
  const find = (spot: Spot) => look(centred(place(spot), Math.max(4, target.current.zoom), size));
  useWheel(area, target, zoom);
  const hand = useHand(target, look, size);

  const choose = (someone: Chosen) => {
    setChosen(someone);
    // Out from under the window that opens: at the right of a large map, at the bottom of a small one.
    const { left, top } = place(someone);
    const { zoom, x, y } = target.current;
    const at = { x: left * width * zoom + x, y: top * height * zoom + y };
    if (width >= 640) look(moved(target.current, Math.min(0, width - 420 - at.x), 0, size));
    else look(moved(target.current, 0, Math.min(0, height * 0.35 - at.y), size));
  };
  /** The people that can be told apart from here. */
  const seen = () => squares.filter(({ level }) => dotsShown(camera.current.zoom, level) >= 0.5).flatMap((square) => square.people);
  const under = (event: { clientX: number; clientY: number }, reach: number) => {
    if (!box.current || dotsShown(camera.current.zoom) < 0.5) return null;
    const { left, top } = box.current.getBoundingClientRect();
    return nearest(seen(), { x: event.clientX - left, y: event.clientY - top }, reach, place, camera.current, size);
  };
  useEffect(() => {
    if (!chosen) return;
    // Before the full screen hears it, which would close too.
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setChosen(null);
      box.current?.focus({ preventScroll: true });
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [chosen]);

  const onClick = (event: MouseEvent<HTMLElement>) => {
    const friend = (event.target as Element).closest<HTMLElement>("a")?.closest<HTMLElement>("[data-x]");
    if (friend) {
      if (!isPlain(event)) return;
      const person = friends.find(({ code }) => code === friend.dataset.code);
      if (person) choose({ ...spotOf(friend), person });
      return;
    }
    // The second press of a double one, which zooms.
    if (event.detail > 1) return;
    if (!chosen && dotsShown(camera.current.zoom) < 0.5) {
      // Nobody can be told apart from here: it takes one there.
      const { left, top } = box.current!.getBoundingClientRect();
      zoom(CLOSE / target.current.zoom, { x: event.clientX - left, y: event.clientY - top });
      return;
    }
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    const someone = under(event, isTouch ? REACH.touch : REACH.mouse);
    if (someone?.person) choose({ ...someone, person: someone.person });
    else setChosen(null);
    // A finger does not hover: it learns here that this one has no name.
    if (isTouch) setPointed(someone?.person ? null : someone);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target !== box.current || event.ctrlKey || event.metaKey || event.altKey) return;
    const far = 80;
    const arrows: Record<string, [number, number]> = { ArrowLeft: [far, 0], ArrowRight: [-far, 0], ArrowUp: [0, far], ArrowDown: [0, -far] };
    if (event.key === "+" || event.key === "=") zoom(STEP);
    else if (event.key === "-") zoom(1 / STEP);
    else if (event.key === "0") look(WHOLE);
    else if (event.key === "Enter") {
      const someone = nearest(squares.flatMap((square) => square.people).filter(({ person }) => person), { x: width / 2, y: height / 2 }, Infinity, place, camera.current, size);
      if (someone?.person) {
        if (target.current.zoom < CLOSE) find(someone);
        choose({ ...someone, person: someone.person });
      }
    } else if (arrows[event.key] && target.current.zoom > 1) look(moved(target.current, ...arrows[event.key]!, size));
    else return;
    event.preventDefault();
  };
  const isFriend = ({ person }: Someone) => friends.some((friend) => friend.code === person?.code);
  const ringOf = (someone: Someone) => (isFriend(someone) ? 32 : 2 * dotRadius(scale, closeness) + 10);

  return (
    <div className="relative flex size-full flex-col">
      {title && (
        // What passes under it fades away: names and faces would be mixed with it.
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 z-10 bg-linear-to-b from-page/90 via-page/85 via-65% to-transparent pb-10",
            full ? "p-5 pr-20 sm:px-6 sm:pr-24" : "px-4 pt-3",
          )}
        >
          {title((friend) => {
            // Come closer, they may be out of sight.
            if (target.current.zoom > 1) find(friend);
            choose({ x: friend.x, y: friend.y, person: friend });
          })}
        </div>
      )}
      {/* However low the window, there is a map to see. */}
      <div ref={area} className="relative min-h-56 flex-1">
        <div
          ref={box}
          role="group"
          tabIndex={0}
          aria-label={t("Map of tastes. Arrows move it, plus and minus zoom, Enter shows who is in the middle.")}
          className={cn(
            "absolute inset-0 cursor-grab overflow-clip select-none active:cursor-grabbing",
            full ? "touch-none" : "touch-pan-y rounded-3xl",
            isFar && "cursor-zoom-in",
            pointed?.person && "cursor-pointer",
          )}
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
          onClick={onClick}
          onPointerLeave={() => setPointed(null)}
          {...hand}
          onPointerMove={(event) => {
            hand.onPointerMove(event);
            if (event.pointerType === "touch") return;
            const isOnFace = (event.target as Element).closest("a");
            setPointed(event.buttons === 0 && !isOnFace ? under(event, REACH.mouse) : null);
          }}
        >
          <canvas ref={canvas} className={cn("absolute inset-0 size-full", pictures ? "animate-in fade-in duration-1000" : "opacity-0")} role="img" aria-label={tn(map.nb_people, "{n} person, placed by taste", "{n} people, placed by taste", {}, exact)} />
          {named.map((landmark) => (
            <span key={landmark.name} {...pin(landmark)} className="pointer-events-none absolute top-0 left-0 will-change-transform">
              <span className="block w-max max-w-32 animate-in text-center font-display text-xs leading-tight font-bold text-foreground fade-in duration-500 [text-shadow:0_0_6px_var(--color-page),0_0_3px_var(--color-page),0_0_2px_var(--color-page)] sm:text-sm">
                {landmark.name}
              </span>
            </span>
          ))}
          <Friends friends={friends} chosen={chosen?.person.code} />
          {me && user && (
            <div {...pin(me)} className="pointer-events-none absolute top-0 left-0 z-10 will-change-transform" role="img" aria-label={t("You")}>
              <Avatar person={user} className="size-9 ring-3 ring-foreground" />
            </div>
          )}
          {/* A friend who is chosen has the ring on their picture. */}
          {[chosen && isFriend(chosen) ? null : chosen, pointed].map(
            (someone, i) =>
              someone && (
                <div key={i} {...pin(someone)} className="pointer-events-none absolute top-0 left-0 z-20">
                  <span className="block rounded-full ring-2 ring-foreground" style={{ width: ringOf(someone), height: ringOf(someone) }} />
                  {someone === pointed && (
                    <span className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded-lg bg-foreground px-2.5 py-1 text-[0.8125rem] font-medium whitespace-nowrap text-page">
                      {someone.person?.username ?? t("Private profile")}
                    </span>
                  )}
                </div>
              ),
          )}
        </div>
        <div className={cn("absolute right-4 z-10", full ? "top-5 sm:right-5" : "bottom-4")}>{corner}</div>
        <div className={cn("absolute items-center gap-2", full ? "bottom-5 left-4 flex sm:left-5" : "bottom-4 left-4 hidden sm:flex")}>
          <ZoomLine ref={zoomLine} closest={size.closest} onStep={zoom} onZoom={(to) => look(zoomed(target.current, to / target.current.zoom, { x: width / 2, y: height / 2 }, size), true)} />
          {me && user && (
            <Button variant="secondary" className="bg-elevated pl-2 hover:bg-muted" onClick={() => find(me)}>
              <Avatar person={user} className="size-6" /> {t("Find me")}
            </Button>
          )}
        </div>
        {chosen && (
          <aside
            aria-label={t("Preview of {name}", { name: chosen.person.username })}
            className={cn(
              "fixed inset-x-2 bottom-2 z-30 max-h-[60dvh] animate-in overflow-y-auto rounded-3xl bg-popover shadow-2xl ring-1 ring-foreground/10 duration-200 fade-in slide-in-from-bottom-2 sm:absolute sm:inset-x-auto sm:right-4 sm:bottom-auto sm:w-88",
              full ? "sm:top-32 sm:max-h-[calc(100%-9rem)]" : "sm:top-24 sm:max-h-[calc(100%-6rem)]",
            )}
          >
            <PocketProfile key={chosen.person.code} code={chosen.person.code} className="p-5" />
            <Button variant="ghost" size="icon-sm" className="absolute top-3 right-3" aria-label={t("Close")} onClick={() => setChosen(null)}>
              <XIcon />
            </Button>
          </aside>
        )}
      </div>
    </div>
  );
}

/** Apart, so that a zoom does not draw all these faces again. */
const Friends = memo(function Friends({ friends, chosen }: { friends: TasteMap["friends"]; chosen?: string }) {
  return (
    <ul aria-label={t("Your friends on the map")}>
      {friends.map((friend) => (
        <li key={friend.user_id} {...pin(friend)} data-code={friend.code} className={cn("absolute top-0 left-0 will-change-transform hover:z-10", friend.code === chosen && "z-10")}>
          <Link
            to={profilePath(friend)}
            aria-label={friend.username}
            data-tip={friend.username}
            // The map shows a preview instead.
            onClick={(event) => isPlain(event) && event.preventDefault()}
            className={cn(
              "relative block rounded-full ring-2 ring-page transition-transform hover:scale-125",
              friend.code === chosen && "after:absolute after:-inset-1 after:rounded-full after:ring-2 after:ring-foreground",
            )}
          >
            <Avatar person={friend} className="size-6" />
          </Link>
        </li>
      ))}
    </ul>
  );
});

/** Otherwise they ask for a new tab. */
const isPlain = (event: MouseEvent) => !event.ctrlKey && !event.metaKey && !event.shiftKey;

/** Where it is, for the view to move it without a new render. */
const pin = ({ x, y }: Spot) => ({ "data-x": x, "data-y": y });
const spotOf = ({ dataset }: HTMLElement): Spot => ({ x: Number(dataset.x), y: Number(dataset.y) });

interface ZoomLineProps {
  /** Tells it how close the view is. */
  ref: Ref<(zoom: number) => void>;
  closest: number;
  onZoom: (zoom: number) => void;
  onStep: (by: number) => void;
}

/** The same line as the volume. Apart, so that only it is drawn again as the view moves. */
function ZoomLine({ ref, closest, onZoom, onStep }: ZoomLineProps) {
  const [value, setValue] = useState(0);
  // Each step of the line comes closer by as much.
  useImperativeHandle(ref, () => (zoom) => setValue(Math.round((100 * Math.log(zoom)) / Math.log(closest))), [closest]);
  return (
    <div className="flex h-10 items-center gap-2 rounded-full bg-elevated px-1">
      <Button variant="ghost" size="icon-sm" aria-label={t("Zoom out")} onClick={() => onStep(1 / STEP)}><MinusIcon /></Button>
      <Slider label={t("Zoom")} value={value} onChange={(to) => onZoom(closest ** (to / 100))} className="w-24" />
      <Button variant="ghost" size="icon-sm" aria-label={t("Zoom in")} onClick={() => onStep(STEP)}><PlusIcon /></Button>
    </div>
  );
}
