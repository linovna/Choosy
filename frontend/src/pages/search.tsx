import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { LoaderCircleIcon } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { DuelIcon } from "@/components/brand";
import { Count } from "@/components/count";
import { ErrorState, Skeleton } from "@/components/feedback";
import { Cover } from "@/components/cover";
import { SearchField } from "@/components/ui/search-field";
import type { Album } from "@/lib/api";
import { albumSearchQuery, deezerSearchQuery } from "@/lib/queries";
import { useMyAlbum } from "@/lib/use-my-album";

const GRID = "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 md:grid-cols-4 xl:grid-cols-6";
const TYPING_PAUSE = 250;
/** Deezer is asked once the typing seems over: its quota is shared by everyone. */
const DEEZER_PAUSE = 800;
/** One letter finds nothing useful; Enter still sends it. */
const DEEZER_MIN_LENGTH = 2;

/** Albums and how everyone ranks them: those ranked here while typing, then all the others, from Deezer. */
export function SearchPage() {
  // In the address, so that Back finds the results again.
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const [typed, setTyped] = useState(q);
  /** The last search sent to Deezer. */
  const [asked, setAsked] = useState(q);

  const shown = useRef(q);
  const timer = useRef<number>(undefined);

  const show = (next: string) => {
    shown.current = next;
    setParams(next ? { q: next } : {}, { replace: true, preventScrollReset: true });
  };
  const type = (value: string) => {
    setTyped(value);
    const text = value.trim();
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      show(text);
      if (text.length >= DEEZER_MIN_LENGTH) timer.current = window.setTimeout(() => setAsked(text), DEEZER_PAUSE - TYPING_PAUSE);
    }, TYPING_PAUSE);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    window.clearTimeout(timer.current);
    show(typed.trim());
    setAsked(typed.trim());
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // "Search" in the side bar, from this very page, starts afresh.
  useEffect(() => {
    if (q === "" && shown.current !== "") {
      window.clearTimeout(timer.current);
      shown.current = "";
      setTyped("");
      setAsked("");
    }
  }, [q]);

  const here = useQuery({ ...albumSearchQuery(q), placeholderData: keepPreviousData });
  const deezer = useQuery({ ...deezerSearchQuery(asked), enabled: asked !== "" });
  const known = new Set(here.data?.map((album) => album.album_id));
  const others = asked === q ? deezer.data?.filter((album) => !known.has(album.album_id)) : undefined;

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
      ) : (
        <>
          {here.data.length > 0 && <Results title={q ? "Ranked on Choosy" : "Most ranked"} albums={here.data} />}
          {q === "" ? (
            here.data.length === 0 && <p className="text-muted-foreground">No album has been ranked yet. Look for one to be the first.</p>
          ) : asked === q && deezer.error ? (
            <ErrorState error={deezer.error} onRetry={() => void deezer.refetch()} />
          ) : others?.length === 0 ? (
            known.size === 0 && <p className="text-muted-foreground">No album matches “{q}”.</p>
          ) : (
            (others || asked === q || q.length >= DEEZER_MIN_LENGTH) && <Results title={known.size > 0 ? "More albums" : "Albums"} albums={others} />
          )}
        </>
      )}
    </>
  );
}

/** Without albums, they are on their way. */
function Results({ title, albums }: { title: string; albums?: Album[] }) {
  return (
    <section aria-label={title} className="mb-12">
      <h2 className="mb-5 text-2xl">{title}</h2>
      {albums ? (
        <ul className={GRID}>
          {albums.map((album) => (album.nb_people + album.nb_friends > 0 ? <RankedCard key={album.album_id} album={album} /> : <NewCard key={album.album_id} album={album} />))}
        </ul>
      ) : (
        <Loading />
      )}
    </section>
  );
}

const HIT = "block w-full truncate text-left font-semibold after:absolute after:inset-0 after:rounded-cover";

/** Opens what everyone thinks of it. */
function RankedCard({ album }: { album: Album }) {
  return (
    <Card
      album={album}
      detail={
        // A friend may rank it without counting for everyone.
        <>Ranked by {album.nb_people > 0 ? <Count n={album.nb_people} one="person" many="people" /> : <Count n={album.nb_friends} one="friend" />}</>
      }
    >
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
