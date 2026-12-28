import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckIcon } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Cover } from "@/components/cover";
import { Button } from "@/components/ui/button";
import { ErrorText } from "@/components/ui/dialog";
import { api, type Playlist } from "@choosy/shared/api";
import { atATime, IMPORTS_AT_ONCE } from "@choosy/shared/at-a-time";
import { cn } from "@/lib/cn";
import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { deezerLink } from "@choosy/shared/kinds";
import { finalQuery, playlistQuery, playlistsQuery } from "@choosy/shared/queries";

/** A wall of covers to choose from, then one button that imports them all and starts. */

export const WALL = "grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-4 sm:gap-x-4 sm:gap-y-6 xl:grid-cols-6";

/** A cover is never wider than 230 pixels there: the big one is for dense screens only. */
export const DENSE = window.devicePixelRatio > 1;

export interface Pick {
  kind: Playlist["kind"];
  /** On Deezer. */
  id: number;
  title: string;
}

/** What could not be imported does not hold back the rest. */
async function importAll(picks: Pick[], onProgress: (done: number) => void) {
  const imported = new Map<Pick, Playlist>();
  const missing: Pick[] = [];
  let failure: unknown;
  onProgress(0);
  await atATime(picks, IMPORTS_AT_ONCE, async (pick) => {
    try {
      imported.set(pick, (await api.importPlaylist(deezerLink(pick.kind, pick.id), false)).playlist);
    } catch (error) {
      failure = error;
      missing.push(pick);
    }
    onProgress(imported.size + missing.length);
  });
  const first = picks.flatMap((pick) => imported.get(pick) ?? [])[0];
  if (!first) throw failure;
  return { first, missing };
}

/** Imports what was picked, then opens the first duel, on the first one. `onLeave`: that page is on its way. */
export function useImportPicks(onLeave?: () => void) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [done, setDone] = useState(0);
  const start = useMutation({
    mutationFn: (picks: Pick[]) => importAll(picks, setDone),
    // Here and not next to `mutate`: the list of playlists is no longer empty, which can take this page away first.
    onSuccess: async ({ first, missing }) => {
      if (missing.length > 0) toast.error(t("Not imported: {titles}. Try again later.", { titles: missing.map((p) => p.title).join(", ") }));
      // The duel page starts with it. The list, where the others are, is loaded again.
      client.setQueryData(playlistQuery(first.playlist_id).queryKey, first);
      onLeave?.();
      const opened = navigate(`/playlists/${first.playlist_id}/duel`, { state: { from: "/" }, viewTransition: true });
      void client.invalidateQueries({ queryKey: playlistsQuery.queryKey, exact: true });
      // Out of date, but only asked for again by the next page that shows them.
      void client.invalidateQueries({ queryKey: finalQuery.queryKey, refetchType: "none" });
      void client.invalidateQueries({ queryKey: ["profile"], refetchType: "none" });
      // The button stays busy until then: a second click would import everything again.
      await opened;
    },
  });
  return { ...start, done };
}

const BADGE = "h-9 shrink-0 rounded-full px-4 text-sm font-semibold shadow-md transition duration-150 active:scale-[0.97]";

/** Shows a part of the wall only. `quiet`: brings more badges rather than showing something. */
export function WallBadge({ quiet, className, ...props }: ComponentProps<"button"> & { quiet?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        BADGE,
        quiet
          ? "border border-input bg-page text-muted-foreground hover:text-foreground"
          : props["aria-pressed"]
            ? "bg-foreground text-page"
            : "bg-elevated text-foreground hover:brightness-125",
        className,
      )}
      {...props}
    />
  );
}

/** Stay at hand along the wall, under the top bar of small screens, where they scroll sideways. */
export function WallBadges({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      role="group"
      aria-label={t("Categories")}
      className={cn(
        "sticky top-16 z-10 -mx-4 flex gap-2 overflow-x-auto bg-linear-to-b from-page from-75% to-transparent px-4 pt-3 pb-5 [scrollbar-width:none] sm:-mx-8 sm:flex-wrap sm:px-8 lg:top-0",
        className,
      )}
      {...props}
    />
  );
}

interface PickTileProps {
  title: string;
  author: string | null;
  /** Instead of the author, what makes this one different. */
  note?: string;
  cover: string | null;
  picked: boolean;
  /** Nothing happens to a touch: no more can be picked, or they are being imported. */
  locked: boolean;
  /** No more can be picked. */
  faded: boolean;
  onToggle: () => void;
}

export function PickTile({ title, author, note, cover, picked, locked, faded, onToggle }: PickTileProps) {
  return (
    <button
      type="button"
      aria-pressed={picked}
      aria-disabled={locked}
      aria-label={(author ? t("{title} by {author}", { title, author }) : title) + (note ? `, ${note}` : "")}
      onClick={() => !locked && onToggle()}
      className={cn(
        "group relative block w-full rounded-cover text-left transition duration-200 ease-out-soft focus-visible:outline-offset-4 active:not-aria-disabled:scale-[0.97]",
        faded && "opacity-35",
      )}
    >
      <Cover
        src={cover}
        className={cn(
          "w-full transition duration-200 group-hover:not-group-aria-disabled:brightness-115",
          picked && "ring-3 ring-primary ring-offset-2 ring-offset-page",
        )}
      />
      <span className="mt-2.5 block truncate text-xs font-semibold sm:text-sm">{title}</span>
      <span className="block truncate text-xs text-muted-foreground sm:text-sm">{note ?? author}</span>
      {picked && (
        <span className="absolute top-2 right-2 grid size-7 animate-in place-items-center rounded-full bg-primary text-primary-foreground shadow-lg duration-200 ease-out-soft zoom-in-50 fade-in">
          <CheckIcon className="size-4" strokeWidth={3} aria-hidden />
        </span>
      )}
    </button>
  );
}

interface PicksBarProps {
  count: number;
  full: boolean;
  start: ImportState;
  onStart: () => void;
  /** Another button, next to the main one. */
  children?: ReactNode;
}

type ImportState = { isPending: boolean; error: Error | null; done: number };

/** At the bottom of the window along the wall: how many are picked, and the button that starts. */
export function PicksBar({ count, full, start, onStart, children }: PicksBarProps) {
  return (
    <div className="sticky bottom-0 z-20 -mx-4 mt-2 -mb-16 flex flex-col items-center gap-3 bg-linear-to-t from-page from-[calc(100%-2.5rem)] to-transparent px-4 pt-12 pb-5 sm:-mx-8">
      {/* The limit is only told to those who reach it: shown before, it would look like a number to reach. */}
      <p role="status" className="text-sm font-medium empty:hidden">
        {start.isPending ? count > 1 && t("Importing {done} of {all}", { done: Math.min(start.done + 1, count), all: count }) : full && !start.error && t("That's plenty to start with.")}
      </p>
      {start.error && <ErrorText>{start.error.message}</ErrorText>}
      <div className="flex items-center gap-2 sm:gap-3">
        <Button size="lg" onClick={onStart} busy={start.isPending} disabled={count === 0} className="max-sm:px-4 max-sm:text-sm">
          {t("Start ranking // what was picked")}
          {count > 0 && (
            <span className="tabular-nums opacity-75" aria-label={tn(count, "{n} picked", "{n} picked")}>
              {count}
            </span>
          )}
        </Button>
        {children}
      </div>
    </div>
  );
}
