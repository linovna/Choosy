import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { AlbumCard } from "@/components/album-card";
import { useShell } from "@/components/app-shell";
import { Count } from "@/components/count";
import { Cover } from "@/components/cover";
import { ErrorState, Skeleton } from "@/components/feedback";
import { PageHead } from "@/components/page-head";
import { PersonRow } from "@/components/person-row";
import { SearchField } from "@/components/ui/search-field";
import type { Album } from "@choosy/shared/api";
import { invitePath } from "@/lib/invites";
import { remember, useRecent } from "@/lib/recent";
import { thumbnail } from "@choosy/shared/cover-size";
import { authorOf, deezerLinkIn, inviteIn } from "@choosy/shared/kinds";
import { searched } from "@choosy/shared/music-list";
import { albumSearchQuery, deezerSearchQuery, peopleSearchQuery, playlistsQuery, useMe } from "@choosy/shared/queries";

const GRID = "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 md:grid-cols-4 xl:grid-cols-6";
const TYPING_PAUSE = 250;
/** Deezer is asked once the typing seems over: its quota is shared by everyone. */
const DEEZER_PAUSE = 800;
/** One letter finds nothing useful; Enter still sends it. */
const DEEZER_MIN_LENGTH = 2;

/** One field for everything: my music, people, then the albums, those ranked here while typing and all the others, from Deezer. */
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
    // A link needs no search: it says what it leads to.
    const invite = inviteIn(value, window.location.host);
    if (invite) return void navigate(invitePath(invite));
    const link = deezerLinkIn(value);
    if (link) return openImport(link);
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

  const { data: me } = useMe();
  const { openImport } = useShell();
  const navigate = useNavigate();
  const here = useQuery({ ...albumSearchQuery(q), placeholderData: keepPreviousData });
  const deezer = useQuery({ ...deezerSearchQuery(asked), enabled: asked !== "" });
  const known = new Set(here.data?.map((album) => album.album_id));
  const others = asked === q ? deezer.data?.filter((album) => !known.has(album.album_id)) : undefined;

  return (
    <>
      <title>Search · Choosy</title>
      <PageHead title="Search" />
      <form role="search" onSubmit={submit} className="mt-2 mb-8">
        <SearchField
          label="Search, or paste a link of Deezer"
          placeholder={me?.is_guest ? "Album, artist or link of Deezer" : "Album, artist, person or link of Deezer"}
          value={typed}
          onChange={type}
          maxLength={100}
          autoComplete="off"
          enterKeyHint="search"
          autoFocus
          className="block max-w-xl"
        />
      </form>

      {q === "" ? <Lately /> : <Known q={q} />}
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

/** Of my own music, and of the people: the albums are what most come for. */
const FEW = 3;

/** What I already have by that name, and who has it. */
function Known({ q }: { q: string }) {
  const { data: me } = useMe();
  const { data: playlists } = useQuery(playlistsQuery);
  const { data: people } = useQuery({ ...peopleSearchQuery(q), enabled: me?.is_guest === false, placeholderData: keepPreviousData });
  const mine = searched(playlists ?? [], [], q).slice(0, FEW);
  if (mine.length + (people?.length ?? 0) === 0) return null;
  return (
    <div className="mb-10 grid gap-x-10 gap-y-8 md:grid-cols-2">
      {mine.length > 0 && (
        <section aria-label="In your music">
          <h2 className="mb-2 text-2xl">In your music</h2>
          <ul>
            {mine.map(({ playlist: p }) => (
              <li key={p.playlist_id} className="relative -mx-3 flex items-center gap-3 rounded-2xl px-3 py-2 transition-colors hover:bg-foreground/10">
                <Cover src={thumbnail(p.picture_med)} className="size-10 rounded-lg" />
                <div className="min-w-0">
                  <Link to={`/playlists/${p.playlist_id}`} className="block truncate font-medium after:absolute after:inset-0 after:rounded-2xl">
                    {p.title}
                  </Link>
                  <p className="truncate text-sm text-muted-foreground">{authorOf(p) ?? "Playlist"}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {people && people.length > 0 && (
        <section aria-label="People">
          <h2 className="mb-2 text-2xl">People</h2>
          <ul>
            {people.slice(0, FEW).map((person) => (
              <PersonRow key={person.code} person={person} onOpen={() => remember({ person })} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** What was opened from here lately. */
function Lately() {
  const recent = useRecent();
  const albums = recent.flatMap((r) => ("album" in r ? [r.album] : []));
  const people = recent.flatMap((r) => ("person" in r ? [r.person] : []));
  if (recent.length === 0) return null;
  return (
    <section aria-label="Lately" className="mb-12">
      <h2 className="mb-5 text-2xl">Lately</h2>
      {people.length > 0 && (
        <ul className="mb-6 flex flex-wrap gap-x-10">
          {people.map((person) => (
            <PersonRow key={person.code} person={person} onOpen={() => remember({ person })} />
          ))}
        </ul>
      )}
      <ul className={GRID}>
        {albums.map((album) => (
          <AlbumCard key={album.album_id} album={album} onOpen={() => remember({ album })} />
        ))}
      </ul>
    </section>
  );
}

/** Without albums, they are on their way. */
function Results({ title, albums }: { title: string; albums?: Album[] }) {
  return (
    <section aria-label={title} className="mb-12">
      <h2 className="mb-5 text-2xl">{title}</h2>
      {albums ? (
        <ul className={GRID}>
          {albums.map((album) => {
            const isRanked = album.nb_people + album.nb_friends > 0;
            return <AlbumCard key={album.album_id} album={album} toEveryone={isRanked} onOpen={() => remember({ album })} detail={isRanked ? <RankedBy album={album} /> : "Not ranked yet"} />;
          })}
        </ul>
      ) : (
        <Loading />
      )}
    </section>
  );
}

/** A friend may rank it without counting for everyone. */
const RankedBy = ({ album }: { album: Album }) => (
  <>Ranked by {album.nb_people > 0 ? <Count n={album.nb_people} one="person" many="people" /> : <Count n={album.nb_friends} one="friend" />}</>
);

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
