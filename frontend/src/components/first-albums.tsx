import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckIcon } from "lucide-react";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Halo } from "@/components/halo";
import { MascotSymbol, type MascotHandle } from "@/components/mascot";
import { Cover } from "@/components/cover";
import { Button } from "@/components/ui/button";
import { ErrorText } from "@/components/ui/dialog";
import { api, type Playlist } from "@/lib/api";
import { cn } from "@/lib/cn";
import { plural } from "@/lib/format";
import { CATEGORIES, FIRST_ALBUMS, MAX_PICKS, type FirstAlbum } from "@/lib/first-albums";
import { deezerLink } from "@/lib/kinds";
import { playlistQuery, playlistsQuery } from "@/lib/queries";
import { coverUrl } from "@/lib/sample-duels";

/** A cover is never wider than 230 pixels here: the big one is for dense screens only. */
const COVER_SIZE = window.devicePixelRatio > 1 ? 500 : 250;

const FIRST_EXTRA = CATEGORIES.find((c) => c.extra);
const BADGE = "h-9 shrink-0 rounded-full px-4 text-sm font-semibold shadow-md transition duration-150 active:scale-[0.97]";

/** One after the other, to spare Deezer. What could not be imported does not hold back the rest. */
async function importAll(albums: FirstAlbum[]) {
  const imported: Playlist[] = [];
  const missing: FirstAlbum[] = [];
  let failure: unknown;
  for (const album of albums) {
    try {
      imported.push((await api.importPlaylist(deezerLink("album", album.id), false)).playlist);
    } catch (error) {
      failure = error;
      missing.push(album);
    }
  }
  const [first] = imported;
  if (!first) throw failure;
  return { first, missing };
}

/** The home page of someone who has nothing to rank yet: pick the albums you know, and the first duel starts. */
export function FirstAlbums({ onImport }: { onImport: () => void }) {
  const [picks, setPicks] = useState<FirstAlbum[]>([]);
  const [category, setCategory] = useState(CATEGORIES[0]!);
  const [allCategories, setAllCategories] = useState(false);
  const eyes = useRef<MascotHandle>(null);
  const wall = useRef<HTMLUListElement>(null);
  const client = useQueryClient();
  const navigate = useNavigate();
  const full = picks.length === MAX_PICKS;

  useEffect(() => eyes.current?.play("plead"), []);

  const start = useMutation({
    mutationFn: () => importAll(picks),
    // Here and not next to `mutate`: the list of playlists is no longer empty, which can take this page away first.
    onSuccess: ({ first, missing }) => {
      if (missing.length > 0) toast.error(`Not imported: ${missing.map((a) => a.title).join(", ")}. Try again later.`);
      // The duel page starts with it. The list, where the others are, is loaded again.
      client.setQueryData(playlistQuery(first.playlist_id).queryKey, first);
      void navigate(`/playlists/${first.playlist_id}/duel`, { state: { from: "/" } });
      void client.invalidateQueries({ queryKey: playlistsQuery.queryKey, exact: true });
    },
  });

  const { reset } = start;
  const toggle = useCallback(
    (album: FirstAlbum, picked: boolean) => {
      reset();
      setPicks((all) => (picked ? all.filter((a) => a !== album) : [...all, album]));
      if (!picked) eyes.current?.play("delight");
    },
    [reset],
  );

  const show = (next: typeof category) => {
    setCategory(next);
    // From far down the wall, the new one is seen from its start.
    if (wall.current && wall.current.getBoundingClientRect().top < 0) wall.current.scrollIntoView();
  };

  const last = picks.at(-1);
  return (
    <section aria-labelledby="first-albums" className="relative isolate pt-6 sm:pt-8">
      <div className="absolute inset-x-[-50vw] -top-8 -z-10 h-80 overflow-hidden mask-b-from-20%" aria-hidden>
        <Halo src={last && coverUrl(last, 250)} opacity={0.3} className="scale-150 blur-[100px] saturate-150" />
      </div>

      <div className="flex flex-col items-center text-center">
        <MascotSymbol ref={eyes} life="lively" follow="everywhere" className="h-16 sm:h-24" />
        <h1 id="first-albums" className="mt-6 text-3xl text-balance sm:text-5xl">
          Which albums do you know by heart?
        </h1>
        <p className="mt-3 text-balance text-muted-foreground">Pick a few, then rank their songs two at a time.</p>
      </div>

      {/* Stays at hand along the wall, under the top bar of small screens, where it scrolls sideways. */}
      <div
        role="group"
        aria-label="Categories"
        className="sticky top-16 z-10 -mx-4 mt-4 flex gap-2 overflow-x-auto bg-linear-to-b from-page from-75% to-transparent px-4 pt-3 pb-5 [scrollbar-width:none] sm:-mx-8 sm:mt-6 sm:flex-wrap sm:justify-center sm:px-8 lg:top-0"
      >
        {CATEGORIES.filter((c) => allCategories || !c.extra).map((c) => (
          <button
            key={c.name}
            type="button"
            aria-pressed={c === category}
            // The focus goes from "More", which leaves, to the first badge it brings.
            autoFocus={c === FIRST_EXTRA}
            onClick={() => show(c)}
            className={cn(
              BADGE,
              c.extra && "animate-in duration-300 ease-out-soft fade-in slide-in-from-left-2",
              c === category ? "bg-foreground text-page" : "bg-elevated text-foreground hover:brightness-125",
            )}
          >
            {c.name}
          </button>
        ))}
        {!allCategories && (
          <button
            type="button"
            aria-label="More categories"
            onClick={() => setAllCategories(true)}
            className={cn(BADGE, "border border-input bg-page text-muted-foreground hover:text-foreground")}
          >
            More
          </button>
        )}
      </div>

      <ul ref={wall} className="mt-1 grid scroll-mt-36 grid-cols-3 gap-x-3 gap-y-4 lg:scroll-mt-20 sm:mt-3 sm:grid-cols-4 sm:gap-x-4 sm:gap-y-6 xl:grid-cols-6">
        {FIRST_ALBUMS.filter(category.has).map((album) => {
          const picked = picks.includes(album);
          return <Album key={album.id} album={album} picked={picked} full={full && !picked} busy={start.isPending} onToggle={toggle} />;
        })}
      </ul>

      <div className="sticky bottom-0 z-20 -mx-4 mt-2 -mb-16 flex flex-col items-center gap-3 bg-linear-to-t from-page from-[calc(100%-2.5rem)] to-transparent px-4 pt-12 pb-5 sm:-mx-8">
        {/* The limit is only told to those who reach it: shown before, it would look like a number to reach. */}
        <p role="status" className="text-sm font-medium empty:hidden">
          {full && !start.error && "That's plenty to start with."}
        </p>
        {start.error && <ErrorText>{start.error.message}</ErrorText>}
        <div className="flex items-center gap-2 sm:gap-3">
          <Button size="lg" onClick={() => start.mutate()} busy={start.isPending} disabled={picks.length === 0} className="max-sm:px-4 max-sm:text-sm">
            Start ranking
            {picks.length > 0 && (
              <span className="tabular-nums opacity-75" aria-label={plural(picks.length, "album")}>
                {picks.length}
              </span>
            )}
          </Button>
          <Button variant="secondary" size="lg" onClick={onImport} disabled={start.isPending} className="max-sm:px-4 max-sm:text-sm">
            Import from Deezer
          </Button>
        </div>
      </div>
    </section>
  );
}

interface AlbumProps {
  album: FirstAlbum;
  picked: boolean;
  /** No more can be picked, this one included. */
  full: boolean;
  busy: boolean;
  onToggle: (album: FirstAlbum, picked: boolean) => void;
}

/** There are more than a hundred: a pick only draws its own again. */
const Album = memo(function Album({ album, picked, full, busy, onToggle }: AlbumProps) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={picked}
        aria-disabled={full || busy}
        aria-label={`${album.title} by ${album.artist}`}
        title={album.title}
        onClick={() => !full && !busy && onToggle(album, picked)}
        className={cn(
          "group relative block w-full rounded-cover text-left transition duration-200 ease-out-soft focus-visible:outline-offset-4 active:not-aria-disabled:scale-[0.97]",
          full && "opacity-35",
        )}
      >
        <Cover
          src={coverUrl(album, COVER_SIZE)}
          className={cn(
            "w-full transition duration-200 group-hover:not-group-aria-disabled:brightness-115",
            picked && "ring-3 ring-primary ring-offset-2 ring-offset-page",
          )}
        />
        <span className="mt-2.5 block truncate text-xs font-semibold sm:text-sm">{album.title}</span>
        <span className="block truncate text-xs text-muted-foreground sm:text-sm">{album.artist}</span>
        {picked && (
          <span className="absolute top-2 right-2 grid size-7 animate-in place-items-center rounded-full bg-primary text-primary-foreground shadow-lg duration-200 ease-out-soft zoom-in-50 fade-in">
            <CheckIcon className="size-4" strokeWidth={3} aria-hidden />
          </span>
        )}
      </button>
    </li>
  );
});
