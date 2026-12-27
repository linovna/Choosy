import { use, useEffect, useLayoutEffect, useRef, type Ref } from "react";
import { Link } from "react-router";
import { Glint, shine, Sparks } from "@/components/brilliance";
import { cn } from "@/lib/cn";
import type { Playlist, RecordName } from "@choosy/shared/api";
import { useCoverTint } from "@/lib/cover-tint";
import { compact, percent, tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { RECORD_NAMES, recordOf } from "@choosy/shared/ranking";
import { metalOf } from "@choosy/shared/record-names";
import { dressOf, nextAct, ONE_OF_EACH, skinNamed, skinOf, someOf, trophyFacets, trophyScene, trophyUrl, type Dressed } from "@choosy/shared/trophies/skins";
import { fitted } from "@choosy/shared/trophies/fits";
import { isMoving, play, stop } from "@/lib/play-motion";
import { WornSkin } from "@/lib/worn-skin";

const DISCS: Record<RecordName, string> = {
  gold: "record-gold",
  platinum: "record-platinum",
  diamond: "record-iridescent",
};

interface RecordDiscProps {
  record: RecordName;
  /** Instead of the one worn here. */
  skin?: string | null;
  /** The ranking, for the skin that is its own. */
  of?: Dressed;
  /** Which ranking earned it: some skins draw each one differently. Without one, the model of the skin. */
  ranking?: number;
  /** The cover of this ranking, the middle size: some skins take its colour. */
  cover?: string | null;
  /** It also moves once it is there, after this many ms. */
  arrives?: number;
  /** Before it moves, in ms: side by side, they follow each other. */
  delay?: number;
  /** A click on the `group` around it moves it too. */
  clickable?: boolean;
  /** A diamond sparkles now and then, even when nobody comes near: for the few places made to look at it. */
  twinkles?: boolean;
  className?: string;
  /** Not among the classes: around the sparks of a diamond, it would be computed again at each twinkle. */
  shadow?: string;
}

/** A record, in the skin of the person it belongs to. It moves when the pointer enters the `group` around it. */
export function RecordDisc({ record, skin, of = {}, ranking, cover, arrives, delay = 0, clickable = false, twinkles = false, className, shadow }: RecordDiscProps) {
  const worn = use(WornSkin);
  const name = skin === undefined ? dressOf(of, worn) : skinOf(skin);
  const tint = useCoverTint(skinNamed(name).tinted ? cover : undefined);
  const url = trophyUrl(name, record, ranking, tint);
  // What the cleanup puts back: the drawing at rest of now, which may be of another skin than when the motion began.
  const atRest = useRef(url);
  // Before the cleanup below, which runs after the page has changed.
  useLayoutEffect(() => {
    atRest.current = url;
  }, [url]);
  const disc = useRef<HTMLElement>(null);
  const diamond = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const { current } = disc;
    if (!current) return;
    const image = current instanceof HTMLImageElement ? current : current.querySelector("img");
    let timers: number[] = [];
    let shown = 0;
    /** `room`: it is drawn smaller in its image, to go past its sides, so the image is made larger. Both at once: it must be ready. */
    const show = (src: string, room = 0) => {
      const turn = ++shown;
      const put = () => {
        if (turn !== shown || !image) return;
        image.src = src;
        image.style.transform = room > 0 ? `scale(${1 + 2 * room})` : "";
      };
      if (room === 0 && !image?.style.transform) return put();
      const next = new Image();
      next.src = src;
      void next.decode().then(put, put);
    };
    const moveAfter = (wait: number) => {
      if (isMoving(current)) return;
      const act = nextAct(name, { record, ranking });
      const ms = play(current, act.motion, wait);
      if (!ms) return;
      if (diamond.current && !act.calm) shine(diamond.current, ms, wait);
      if (!image || !url || !act.scene) return;
      // The same drawing with its parts in motion, for as long as it lasts.
      timers.forEach((timer) => window.clearTimeout(timer));
      timers = [
        window.setTimeout(() => show(trophyScene(name, record, ranking, act, tint)!, act.room), wait),
        window.setTimeout(() => show(url), wait + ms + 100),
      ];
    };
    const move = () => moveAfter(delay);
    if (arrives !== undefined) moveAfter(arrives);
    const group = current.closest(".group");
    group?.addEventListener("pointerenter", move);
    if (clickable) group?.addEventListener("click", move);
    return () => {
      group?.removeEventListener("pointerenter", move);
      group?.removeEventListener("click", move);
      timers.forEach((timer) => window.clearTimeout(timer));
      // One that waits would keep the next from starting.
      stop(current);
      shown++;
      if (image && atRest.current) {
        image.src = atRest.current;
        image.style.transform = "";
      }
    };
  }, [name, record, ranking, tint, url, arrives, delay, clickable]);

  if (record === "diamond")
    return (
      <span ref={diamond} aria-hidden className={cn("relative block", !url && "rounded-full", className)}>
        <span ref={disc} className={cn("relative block size-full", shadow)}>
          {url ? <img src={url} alt="" draggable={false} className="block size-full" /> : <span className={cn("block size-full rounded-full", DISCS.diamond)} />}
          <Glint shape={url} facets={trophyFacets(name)} />
        </span>
        <Sparks twinkles={twinkles} />
      </span>
    );
  if (url) return <img ref={disc as Ref<HTMLImageElement>} src={url} alt="" draggable={false} className={cn("block", shadow, className)} />;
  return <span ref={disc} aria-hidden className={cn("block rounded-full", DISCS[record], shadow, className)} />;
}

interface RankingBadgeProps {
  playlist: Pick<Playlist, "nb_rounds" | "record_progress"> & Partial<Pick<Playlist, "playlist_id" | "picture_med" | "record_skin" | "mixed_skin">>;
  /** Instead of the one worn here. The one chosen for this ranking comes first. */
  skin?: string | null;
  /** On the page of the ranking: its ring is thicker. */
  isMain?: boolean;
  className?: string;
  ref?: Ref<HTMLDivElement>;
}

/** Radii, out of the 20 of the drawing below. */
const RING_EDGE = 19.7;
const RING_WIDTH = 3;
const MAIN_RING_WIDTH = 3.6;
/** A round skin leaves a thin dark line before the ring. The others may go further, each its own way. */
const LINE = 0.8;
/** With no ring left to fill, a diamond takes its place. */
const WITHOUT_RING = 18.6;

/**
 * How far a ranking is: an empty ring that fills up, then a gold record in it once every track is placed. The ring then starts
 * again, up to the next record. The figure shows when the mouse is over the card, which must be a `group`. On a cover, it goes
 * in the corner cut out by `COVER_NOTCH`.
 */
export function RankingBadge({ playlist, skin: given, isMain = false, className, ref }: RankingBadgeProps) {
  const worn = use(WornSkin);
  const skin = dressOf(playlist, given === undefined ? worn : given);
  const { record, next, progress } = recordOf(playlist);
  const label = record ? t("{record} record", { record: metalOf(record) }) : progress > 0 ? t("{share} ranked", { share: percent(progress) }) : t("Not ranked yet");
  const width = isMain ? MAIN_RING_WIDTH : RING_WIDTH;
  const ring = RING_EDGE - width / 2;
  return (
    <div ref={ref} role="img" aria-label={label} className={cn("@container pointer-events-none grid place-items-center", className)}>
      {next && (
        <svg viewBox="-20 -20 40 40" className="absolute inset-0 size-full -rotate-90" fill="none" strokeWidth={width}>
          <circle r={ring} className="stroke-primary/40" />
          {progress > 0 && <circle r={ring} pathLength={1} strokeLinecap="round" strokeDasharray={`${progress} 1`} className="stroke-primary" />}
        </svg>
      )}
      {record ? (
        <span className="absolute inset-0" style={fitted(skin, record, (next ? RING_EDGE - width - LINE : WITHOUT_RING) / 40, next !== undefined)}>
          <RecordDisc record={record} skin={skin} ranking={playlist.playlist_id} cover={playlist.picture_med} className="size-full" />
        </span>
      ) : (
        progress > 0 && (
          // Its size follows the one of the badge.
          <span aria-hidden className="relative text-[37.5cqw] leading-none font-semibold tabular-nums opacity-0 transition-opacity group-hover:opacity-100">
            {Math.floor(progress * 100)}
          </span>
        )
      )}
    </div>
  );
}

/** The place of the badge on a cover, and the cover cut out around it. The two go together. */
export const NOTCH_BADGE = "absolute right-0 bottom-0 size-10 sm:size-12";
export const COVER_NOTCH = "cover-notch-10 sm:cover-notch-12";

/** As many discs as records, up to a small pile; beyond, their number goes with it. */
const MOST_DISCS = 3;

interface RecordShelfProps {
  records: Record<RecordName, number>;
  /** The skins of their owner, who may wear one of each. */
  found: readonly string[];
  /** For one's own: it leads to the wall where they hang. */
  toCollection?: boolean;
  className?: string;
}

/** The records someone has, best first. Never out of how many: adding an album must not look like falling behind. */
export function RecordShelf({ records, found, toCollection = false, className }: RecordShelfProps) {
  const worn = use(WornSkin);
  const owned = RECORD_NAMES.filter((name) => records[name] > 0).reverse();
  if (owned.length === 0) return null;
  // Disc after disc, whatever their metal.
  const mixed = worn === ONE_OF_EACH ? someOf(found, owned.length * MOST_DISCS) : null;
  const shelf = (
    <ul aria-label={t("Records")} className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", !toCollection && className)}>
      {owned.map((name, row) => {
        const n = records[name];
        const label = tn(n, "{n} {record} record", "{n} {record} records", { record: metalOf(name) });
        return (
          <li key={name} data-tip={label} className="group flex items-center">
            <span className="sr-only">{label}</span>
            <span aria-hidden className="flex -space-x-4">
              {Array.from({ length: Math.min(n, MOST_DISCS) }, (_, i) => {
                const skin = mixed ? mixed[row * MOST_DISCS + i]! : skinOf(worn);
                return (
                  <RecordDisc
                    key={i}
                    record={name}
                    skin={skin}
                    ranking={i + 1}
                    delay={i * 80}
                    // Each one is cut out from the next, whatever its shape.
                    className={skinNamed(skin).draw ? "size-8 drop-shadow-[-2px_0_0_var(--color-page)]" : "size-7 ring-2 ring-page"}
                  />
                );
              })}
            </span>
            {n > MOST_DISCS && (
              <span aria-hidden className="ml-2 font-display text-lg font-extrabold tabular-nums">
                {compact(n)}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
  if (!toCollection) return shelf;
  return (
    <Link to="/collection/records" data-tip={t("Your collection")} className={cn("-m-1.5 block w-fit rounded-full p-1.5 transition-colors hover:bg-foreground/10", className)}>
      {shelf}
    </Link>
  );
}
