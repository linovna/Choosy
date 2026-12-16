import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { LoaderCircleIcon } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { DuelIcon } from "@/components/brand";
import { Count } from "@/components/count";
import { ErrorState, Skeleton } from "@/components/feedback";
import { Cover } from "@/components/cover";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import type { Album } from "@/lib/api";
import { albumSearchQuery, deezerSearchQuery } from "@/lib/queries";
import { useMyAlbum } from "@/lib/use-my-album";

const GRID = "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 md:grid-cols-4 xl:grid-cols-6";
const TYPING_PAUSE = 250;

/** Albums and how everyone ranks them: those ranked here while typing, then those of Deezer when asked. */
export function SearchPage() {
  // In the address, so that Back finds the results again.
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const onDeezer = q !== "" && params.has("deezer");
  const [typed, setTyped] = useState(q);
  const text = typed.trim();

  const shown = useRef(q);
  const timer = useRef<number>(undefined);

  const show = (next: string, deezer = false) => {
    // The end of a pause must not undo a search on Deezer asked meanwhile.
    window.clearTimeout(timer.current);
    shown.current = next;
    setParams({ ...(next && { q: next }), ...(deezer && { deezer: "" }) }, { replace: true, preventScrollReset: true });
  };
  const type = (value: string) => {
    setTyped(value);
    window.clearTimeout(timer.current);
    if (value.trim() !== q) timer.current = window.setTimeout(() => show(value.trim()), TYPING_PAUSE);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // "Search" in the side bar, from this very page, starts afresh.
  useEffect(() => {
    if (q === "" && shown.current !== "") {
      window.clearTimeout(timer.current);
      shown.current = "";
      setTyped("");
    }
  }, [q]);

  const here = useQuery({ ...albumSearchQuery(q), placeholderData: keepPreviousData });
  const deezer = useQuery({ ...deezerSearchQuery(q), enabled: onDeezer });
  const known = new Set(here.data?.map((album) => album.album_id));
  const others = deezer.data?.filter((album) => !known.has(album.album_id));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (text) show(text, true);
  };

  return (
    <>
      <title>Search · Choosy</title>
      <h1 className="pt-6 text-3xl sm:text-4xl">Search an album</h1>
      <form role="search" onSubmit={submit} className="mt-6 mb-10">
        <SearchField
          label="Album or artist"
          placeholder="Album or artist"
          value={typed}
          onChange={type}
          maxLength={100}
          autoComplete="off"
          enterKeyHint="search"
          autoFocus
          className="block max-w-xl"
        />
      </form>

      {here.error && !here.data ? (
        <ErrorState error={here.error} onRetry={() => void here.refetch()} />
      ) : !here.data ? (
        <Loading />
      ) : here.data.length > 0 ? (
        <Results title={q ? "Ranked on Choosy" : "Most ranked"} albums={here.data} />
      ) : (
        !onDeezer && (
          <p className="mb-8 text-muted-foreground">{q ? `Nobody has ranked “${q}” yet.` : "No album has been ranked yet. Look for one to be the first."}</p>
        )
      )}

      {onDeezer ? (
        deezer.error ? (
          <ErrorState error={deezer.error} onRetry={() => void deezer.refetch()} />
        ) : !others ? (
          <Loading />
        ) : others.length > 0 ? (
          <Results title="On Deezer" albums={others} />
        ) : (
          <p className="text-muted-foreground">{known.size > 0 ? "Nothing else on Deezer." : `Deezer has no album for “${q}”.`}</p>
        )
      ) : (
        text && (
          <Button variant="secondary" onClick={() => show(text, true)}>
            Search on Deezer
          </Button>
        )
      )}
    </>
  );
}

function Results({ title, albums }: { title: string; albums: Album[] }) {
  return (
    <section aria-label={title} className="mb-12">
      <h2 className="mb-5 text-2xl">{title}</h2>
      <ul className={GRID}>
        {albums.map((album) => (album.nb_people > 0 ? <RankedCard key={album.album_id} album={album} /> : <NewCard key={album.album_id} album={album} />))}
      </ul>
    </section>
  );
}

const HIT = "block w-full truncate text-left font-semibold after:absolute after:inset-0 after:rounded-cover";

/** Opens what everyone thinks of it. */
function RankedCard({ album }: { album: Album }) {
  return (
    <Card album={album} detail={<>Ranked by <Count n={album.nb_people} one="person" many="people" /></>}>
      <Link to={`/albums/${album.album_id}`} title={album.title} className={HIT}>
        {album.title}
      </Link>
    </Card>
  );
}

/** Nobody's ranking can be shown: opens mine, or starts it. */
function NewCard({ album }: { album: Album }) {
  const { mine, start, isStarting } = useMyAlbum(album.album_id);
  return (
    <Card
      album={album}
      detail={mine ? "In your music" : "Not ranked yet"}
      overlay={
        !mine && (
          <span className="absolute right-3 bottom-3 grid size-10 place-items-center rounded-full bg-foreground text-page shadow-lg" aria-hidden>
            {isStarting ? <LoaderCircleIcon className="size-5 animate-spin" /> : <DuelIcon className="size-7" />}
          </span>
        )
      }
    >
      {mine ? (
        <Link to={`/playlists/${mine.playlist_id}`} title={album.title} className={HIT}>
          {album.title}
        </Link>
      ) : (
        <button type="button" onClick={() => !isStarting && start()} aria-busy={isStarting || undefined} aria-label={`Rank ${album.title}`} title={album.title} className={HIT}>
          {album.title}
        </button>
      )}
    </Card>
  );
}

/** `children` is the title, whose link or button covers the whole card. */
function Card({ album, detail, overlay, children }: { album: Album; detail: ReactNode; overlay?: ReactNode; children: ReactNode }) {
  return (
    <li className="group relative min-w-0">
      <div className="relative mb-3">
        <Cover src={album.picture_big ?? album.picture_med} className="w-full transition duration-300 ease-out-soft group-hover:brightness-75" />
        {overlay}
      </div>
      {children}
      <p className="truncate text-sm text-muted-foreground" title={album.artist}>
        {album.artist}
      </p>
      <p className="truncate text-sm text-muted-foreground">{detail}</p>
    </li>
  );
}

function Loading() {
  return (
    <div className={GRID} aria-label="Loading">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i}>
          <Skeleton className="aspect-square" />
          <Skeleton className="mt-3 h-4 w-2/3 rounded-full" />
        </div>
      ))}
    </div>
  );
}
