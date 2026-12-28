import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { AlbumCard } from "@/components/album-card";
import { useShell } from "@/components/app-shell";
import { Count } from "@/components/count";
import { Cover } from "@/components/cover";
import { ErrorState, Skeleton } from "@/components/feedback";
import { GroupList } from "@/components/groups";
import { PageHead } from "@/components/page-head";
import { PersonRow } from "@/components/person-row";
import { SearchField } from "@/components/ui/search-field";
import type { Album } from "@choosy/shared/api";
import { invitePath } from "@/lib/invites";
import { remember, useRecent } from "@/lib/recent";
import { coverUrl, thumbnail } from "@choosy/shared/cover-size";
import { FIRST_ALBUMS } from "@choosy/shared/first-albums";
import { phrase, t } from "@choosy/shared/i18n";
import { authorOf, deezerLinkIn, inviteIn } from "@choosy/shared/kinds";
import { myAlbums, searched } from "@choosy/shared/music-list";
import { albumSearchQuery, deezerSearchQuery, groupSearchQuery, peopleSearchQuery, playlistsQuery, useMe } from "@choosy/shared/queries";

const GRID = "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 md:grid-cols-4 xl:grid-cols-6";
const TYPING_PAUSE = 250;
/** Deezer is asked once the typing seems over: its quota is shared by everyone. */
const DEEZER_PAUSE = 800;
/** One letter finds nothing useful; Enter still sends it. */
const DEEZER_MIN_LENGTH = 2;
/** Of the albums that everyone knows, under the most ranked. */
const WELL_KNOWN = 24;

/** One field for everything: my music, people, then the albums, those ranked here while typing and all the others, from Deezer. */
export function SearchPage() {
  // In the address, so that Back finds the results again.
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const only = scopeOf(params.get("only"));
  const [typed, setTyped] = useState(q);
  /** The last search sent to Deezer. */
  const [asked, setAsked] = useState(q);

  const shown = useRef(q);
  const timer = useRef<number>(undefined);

  const show = (next: string) => {
    shown.current = next;
    setParams({ ...(next && { q: next }), ...(only !== "all" && { only }) }, { replace: true, preventScrollReset: true });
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
  const { data: playlists } = useQuery(playlistsQuery);
  // One comes for something new, and mine are above. Asked for albums only, all are there.
  const mine = only === "albums" && q !== "" ? new Map() : myAlbums(playlists);
  const ranked = here.data?.filter((album) => !mine.has(album.album_id));
  const known = new Set(ranked?.map((album) => album.album_id));
  const wellKnown = FIRST_ALBUMS.filter(({ id }) => !mine.has(id) && !known.has(id))
    .slice(0, WELL_KNOWN)
    .map((album) => ({ album_id: album.id, title: album.title, artist: album.artist, picture_med: coverUrl(album, 250), picture_big: coverUrl(album, 500), nb_people: 0, nb_friends: 0 }));
  const isMineOnly = [...(here.data ?? []), ...(deezer.data ?? [])].some((album) => mine.has(album.album_id));
  const others = asked === q ? deezer.data?.filter((album) => !known.has(album.album_id) && !mine.has(album.album_id)) : undefined;

  return (
    <>
      <title>{t("{page} · Choosy", { page: t("Search // a page") })}</title>
      <PageHead title={t("Search // a page")} />
      <form role="search" onSubmit={submit} className="mt-2 mb-8">
        <SearchField
          label={t("Search, or paste a link of Deezer")}
          placeholder={me?.is_guest ? t("Album, artist or link of Deezer") : t("Album, artist, person or link of Deezer")}
          value={typed}
          onChange={type}
          maxLength={100}
          autoComplete="off"
          enterKeyHint="search"
          autoFocus
          className="block max-w-xl"
        />
      </form>

      {q !== "" && (
        <div role="group" aria-label={t("Show")} className="-mx-4 -mt-3 mb-7 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {SCOPES.filter(({ scope }) => scope !== "people" || me?.is_guest === false).map(({ scope, name }) => (
            <button
              key={scope}
              type="button"
              aria-pressed={scope === only}
              onClick={() => setParams({ q, ...(scope !== "all" && { only: scope }) }, { replace: true, preventScrollReset: true })}
              className="shrink-0 cursor-pointer rounded-full bg-foreground/8 px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-foreground aria-pressed:text-page"
            >
              {t(name)}
            </button>
          ))}
        </div>
      )}
      {q === "" ? <Lately /> : only !== "albums" && <Known q={q} only={only} />}
      {q !== "" && only !== "all" && only !== "albums" ? null : here.error && !here.data ? (
        <ErrorState error={here.error} onRetry={() => void here.refetch()} />
      ) : !ranked ? (
        <Loading />
      ) : (
        <>
          {ranked.length > 0 && <Results title={q ? t("Ranked on Choosy") : t("Most ranked")} albums={ranked} />}
          {q === "" ? (
            wellKnown.length > 0 && <Results title={ranked.length > 0 ? t("More albums") : t("Albums")} albums={wellKnown} isUncounted />
          ) : asked === q && deezer.error ? (
            <ErrorState error={deezer.error} onRetry={() => void deezer.refetch()} />
          ) : others?.length === 0 ? (
            known.size === 0 && !isMineOnly && <p className="text-muted-foreground">{t("No album matches “{text}”.", { text: q })}</p>
          ) : (
            (others || asked === q || q.length >= DEEZER_MIN_LENGTH) && <Results title={known.size > 0 ? t("More albums") : t("Albums")} albums={others} />
          )}
        </>
      )}
    </>
  );
}

const SCOPES = [
  { scope: "all", name: phrase("All") },
  { scope: "albums", name: phrase("Albums") },
  { scope: "mine", name: phrase("Your music") },
  { scope: "people", name: phrase("People") },
  { scope: "groups", name: phrase("Groups") },
] as const;
type Scope = (typeof SCOPES)[number]["scope"];
const scopeOf = (asked: string | null): Scope => SCOPES.find(({ scope }) => scope === asked)?.scope ?? "all";

/** Of my own music, of the people and of the groups, next to the albums: the albums are what most come for. */
const FEW = 3;

/** What I already have by that name, and who has it. Alone, each of them is there in full. */
function Known({ q, only }: { q: string; only: Scope }) {
  const { data: me } = useMe();
  const { data: playlists } = useQuery(playlistsQuery);
  const { data: foundPeople, isPending: findingPeople } = useQuery({ ...peopleSearchQuery(q), enabled: me?.is_guest === false && (only === "all" || only === "people"), placeholderData: keepPreviousData });
  const { data: foundGroups, isPending: findingGroups } = useQuery({ ...groupSearchQuery(q), enabled: only === "all" || only === "groups", placeholderData: keepPreviousData });
  const shown = <T,>(scope: Scope, found: T[] | undefined): T[] => (only === "all" ? (found ?? []).slice(0, FEW) : only === scope ? (found ?? []) : []);
  const mine = shown("mine", searched(playlists ?? [], [], q));
  const people = shown("people", foundPeople);
  const groups = shown("groups", foundGroups);
  if (mine.length + people.length + groups.length === 0) {
    if (only === "all" || (only === "people" && findingPeople) || (only === "groups" && findingGroups)) return null;
    return (
      <p className="text-muted-foreground">
        {only === "mine" ? t("Nothing in your music matches “{text}”.", { text: q }) : only === "people" ? t("Nobody matches “{text}”.", { text: q }) : t("No group matches “{text}”.", { text: q })}
      </p>
    );
  }
  return (
    <div className="mb-10 grid gap-x-10 gap-y-8 md:grid-cols-2">
      {mine.length > 0 && (
        <section aria-label={t("In your music")}>
          <h2 className="mb-2 text-2xl">{t("In your music")}</h2>
          <ul>
            {mine.map(({ playlist: p }) => (
              <li key={p.playlist_id} className="relative -mx-3 flex items-center gap-3 rounded-2xl px-3 py-2 transition-colors hover:bg-foreground/10">
                <Cover src={thumbnail(p.picture_med)} className="size-10 rounded-lg" />
                <div className="min-w-0">
                  <Link to={`/playlists/${p.playlist_id}`} className="block truncate font-medium after:absolute after:inset-0 after:rounded-2xl">
                    {p.title}
                  </Link>
                  <p className="truncate text-sm text-muted-foreground">{authorOf(p) ?? t("Playlist")}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {groups.length > 0 && (
        <section aria-label={t("Groups")} className="order-last">
          <h2 className="mb-2 text-2xl">{t("Groups")}</h2>
          <GroupList label={t("Groups found")} groups={groups} />
        </section>
      )}
      {people.length > 0 && (
        <section aria-label={t("People")}>
          <h2 className="mb-2 text-2xl">{t("People")}</h2>
          <ul>
            {people.map((person) => (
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
  const { data: playlists } = useQuery(playlistsQuery);
  const mine = myAlbums(playlists);
  const albums = recent.flatMap((r) => ("album" in r && !mine.has(r.album.album_id) ? [r.album] : []));
  const people = recent.flatMap((r) => ("person" in r ? [r.person] : []));
  if (albums.length + people.length === 0) return null;
  return (
    <section aria-label={t("Lately")} className="mb-12">
      <h2 className="mb-5 text-2xl">{t("Lately")}</h2>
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
/** `isUncounted`: nobody asked how many people rank them. */
function Results({ title, albums, isUncounted = false }: { title: string; albums?: Album[]; isUncounted?: boolean }) {
  return (
    <section aria-label={title} className="mb-12">
      <h2 className="mb-5 text-2xl">{title}</h2>
      {albums ? (
        <ul className={GRID}>
          {albums.map((album) => {
            const isRanked = album.nb_people + album.nb_friends > 0;
            return <AlbumCard key={album.album_id} album={album} toEveryone={isRanked} onOpen={() => remember({ album })} detail={isRanked ? <RankedBy album={album} /> : !isUncounted && t("Not ranked yet")} />;
          })}
        </ul>
      ) : (
        <Loading />
      )}
    </section>
  );
}

/** A friend may rank it without counting for everyone. */
const RankedBy = ({ album }: { album: Album }) =>
  t("Ranked by {people}", { people: album.nb_people > 0 ? <Count n={album.nb_people} one="person" many="people" /> : <Count n={album.nb_friends} one="friend" /> });

function Loading() {
  return (
    <div className={GRID} aria-label={t("Loading")}>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i}>
          <Skeleton className="aspect-square" />
          <Skeleton className="mt-3 h-4 w-2/3 rounded-full" />
        </div>
      ))}
    </div>
  );
}
