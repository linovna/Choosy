import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { Avatar, profilePath } from "@/components/avatar";
import { ErrorState, Skeleton } from "@/components/feedback";
import { HowWord, TASTES_PATH } from "@/components/how-link";
import { NoOne } from "@/components/people";
import { buttonVariants } from "@/components/ui/button";
import type { TasteMap, TastePlace } from "@/lib/api";
import { exact, percent } from "@/lib/format";
import { tasteMapQuery, useMe } from "@/lib/queries";
import { CELLS, crowding, frame, rarityVerdict, readable, shapeOf, spotsOf } from "@/lib/taste-map";

/** Everyone as a dot, the closer the more their tastes are alike: is mine in the crowd, or on its own? */
export function TasteMapPage() {
  const { data, error, refetch } = useQuery(tasteMapQuery);
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-[60dvh] rounded-3xl" />;
  if (data.dots.length === 0)
    return (
      <NoOne title="The map needs a crowd">
        It opens once {exact(data.people_needed)} people show what they rank. There are {exact(data.nb_people)} so far.
      </NoOne>
    );
  return (
    <div className="flex flex-col gap-8">
      {data.me ? <Rarity me={data.me} nbPeople={data.nb_people} /> : <NotPlaced />}
      <Map map={data} />
    </div>
  );
}

function Rarity({ me, nbPeople }: { me: TastePlace; nbPeople: number }) {
  return (
    <section aria-label="How rare my taste is" className="grid items-end gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
      <div>
        <h2 className="text-3xl sm:text-4xl">{rarityVerdict(me.rarity)}</h2>
        <p className="mt-3 text-muted-foreground">
          {!me.is_sure && "An early guess. "}
          <HowWord to={`${TASTES_PATH}#niche`}>{comparedTo(me.rarity)}</HowWord> of {exact(nbPeople)} people. {sharedBy(me.share)}
        </p>
      </div>
      <div>
        <div className="relative h-2 rounded-full bg-linear-to-r from-foreground/70 via-primary to-primary/15">
          <span
            className="absolute top-1/2 size-5 -translate-1/2 rounded-full border-4 border-page bg-foreground"
            style={{ left: `${100 * Math.min(0.98, Math.max(0.02, me.rarity))}%` }}
          />
        </div>
        <div className="mt-3 flex justify-between text-sm text-muted-foreground" aria-hidden>
          <span>Mainstream</span>
          <span>Niche</span>
        </div>
      </div>
    </section>
  );
}

/** Never "than 0%" nor "than 100%", at either end. */
function comparedTo(rarity: number): string {
  const others = rarity >= 0.5 ? rarity : 1 - rarity;
  return `${rarity >= 0.5 ? "Rarer" : "More common"} than ${percent(Math.min(0.99, others))}`;
}

function sharedBy(share: number): string {
  const people = Math.round(100 * share);
  if (people === 0) return "Fewer than 1 in 100 share it.";
  return `About ${people} in 100 share it.`;
}

function NotPlaced() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="text-muted-foreground">Rank an album or two to find your place among them.</p>
      <Link to="/music" className={buttonVariants({ variant: "secondary" })}>Your music</Link>
    </div>
  );
}

/** Dots on a canvas, for there are thousands; what has a name is above, as text and links. */
function Map({ map }: { map: TasteMap }) {
  const { data: user } = useMe();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const { dots, landmarks, friends, me } = map;
  const spots = useMemo(() => spotsOf(dots), [dots]);
  const { width, height } = size;
  const { place } = useMemo(
    () => frame(me ? [...spots, me] : spots, width || 1, height || 1, width < 640 ? 20 : 40),
    [spots, me, width, height],
  );
  useEffect(() => {
    if (canvas.current && width > 0) paint(canvas.current, spots.map(place), width, height);
  }, [spots, place, width, height]);

  const at = (spot: { x: number; y: number }) => {
    const { left, top } = place(spot);
    return { left: `${100 * left}%`, top: `${100 * top}%` };
  };
  return (
    <figure className="-mx-4 sm:mx-0">
      <div ref={box} style={{ aspectRatio: shapeOf(spots) }} className="relative max-h-[max(24rem,70dvh)] w-full overflow-hidden">
        <canvas ref={canvas} className="absolute inset-0 size-full animate-in fade-in duration-1000" role="img" aria-label={`${exact(map.nb_people)} people, placed by taste`} />
        {readable(landmarks, me ? [me, ...friends] : friends, place, width, height).map((landmark) => (
          <span
            key={landmark.name}
            style={at(landmark)}
            className="pointer-events-none absolute max-w-32 -translate-1/2 text-center font-display text-xs leading-tight font-bold text-foreground [text-shadow:0_0_6px_var(--color-page),0_0_3px_var(--color-page),0_0_2px_var(--color-page)] sm:text-sm"
          >
            {landmark.name}
          </span>
        ))}
        <ul aria-label="Your friends on the map">
          {friends.map((friend) => (
            <li key={friend.user_id} style={at(friend)} className="absolute -translate-1/2 hover:z-10">
              <Link to={profilePath(friend.username)} aria-label={friend.username} title={friend.username} className="block rounded-full ring-2 ring-page transition-transform hover:scale-125">
                <Avatar person={friend} className="size-6" />
              </Link>
            </li>
          ))}
        </ul>
        {me && user && (
          <div style={at(me)} className="pointer-events-none absolute z-10 -translate-1/2" role="img" aria-label="You">
            <Avatar person={user} className="size-9 ring-3 ring-foreground" />
          </div>
        )}
      </div>
      <figcaption className="mt-4 px-4 text-center text-sm text-muted-foreground sm:px-0">
        Each dot is someone. The closer two dots, <HowWord to={`${TASTES_PATH}#map`}>the closer their tastes</HowWord>.
      </figcaption>
    </figure>
  );
}

const SHADES = 12;

function paint(canvas: HTMLCanvasElement, points: { left: number; top: number }[], width: number, height: number) {
  const pen = canvas.getContext("2d");
  if (!pen) return;
  const sharpness = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * sharpness);
  canvas.height = Math.round(height * sharpness);
  pen.scale(sharpness, sharpness);
  const tokens = getComputedStyle(canvas);
  const [purple, light] = [tokens.getPropertyValue("--color-primary"), tokens.getPropertyValue("--color-foreground")];
  const crowd = crowding(points);

  // Where people gather, a light: a small picture of the crowd, as purple as it is dense, enlarged until it is smooth.
  const glow = document.createElement("canvas");
  glow.width = glow.height = CELLS;
  const brush = glow.getContext("2d");
  if (brush) {
    brush.fillStyle = purple;
    brush.fillRect(0, 0, CELLS, CELLS);
    const picture = brush.getImageData(0, 0, CELLS, CELLS);
    crowd.grid.forEach((n, i) => (picture.data[4 * i + 3] = 150 * n ** 1.2));
    brush.putImageData(picture, 0, 0);
    pen.imageSmoothingQuality = "high";
    pen.drawImage(glow, 0, 0, width, height);
  }
  const dot = width < 640 ? 1.1 : 1.5;
  for (let shade = 0; shade < SHADES; shade++) {
    const part = shade / (SHADES - 1);
    pen.globalAlpha = 0.6 + 0.4 * part;
    pen.fillStyle = `color-mix(in oklab, ${light} ${Math.round(10 + 85 * part)}%, ${purple})`;
    pen.beginPath();
    for (const point of points) {
      if (Math.round(crowd.at(point) * (SHADES - 1)) !== shade) continue;
      const [x, y] = [point.left * width, point.top * height];
      pen.moveTo(x + dot, y);
      pen.arc(x, y, dot, 0, 2 * Math.PI);
    }
    pen.fill();
  }
}
