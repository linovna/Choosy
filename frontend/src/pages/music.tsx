import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownIcon, ArrowUpIcon, ChevronDownIcon, LayoutGridIcon, ListFilterIcon, ListIcon, MusicIcon, PlusIcon } from "lucide-react";
import { memo, useDeferredValue, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { useShell } from "@/components/app-shell";
import { Cover } from "@/components/cover";
import { EmptyState, ErrorState, RankingProgress, Skeleton } from "@/components/feedback";
import { PageHead } from "@/components/page-head";
import { PlaylistCard } from "@/components/playlist-card";
import { PlaylistMenu } from "@/components/playlist-menu";
import { RankCover } from "@/components/rank-cover";
import { RankingBadge, RecordDisc } from "@/components/ranking-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { SearchField } from "@/components/ui/search-field";
import { Tab, Tabs } from "@/components/ui/tabs";
import { Tooltip } from "@/components/ui/tooltip";
import { HiddenSign } from "@/components/visibility";
import type { Playlist, SongFound } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { compact, exact, formatDaysAgo, nth, percent } from "@choosy/shared/format";
import { onIntent } from "@/lib/intent";
import { phrase, t } from "@choosy/shared/i18n";
import { authorOf, byKind } from "@choosy/shared/kinds";
import { found, sorted, SORTS, STATUSES, type Sort, type Status } from "@choosy/shared/music-list";
import { readFilters, writeFilters, type Filters } from "@/lib/music-filters";
import { preferences, usePreference } from "@/lib/preferences";
import { thumbnail } from "@choosy/shared/cover-size";
import { useDebounced } from "@choosy/shared/use-debounced";
import { playlistsQuery, prefetchPlaylist, songSearchQuery } from "@choosy/shared/queries";
import { recordOf } from "@choosy/shared/ranking";
import { metalOf } from "@choosy/shared/record-names";

/** Everything one ranks, with its figures: to look over, to sort, and to find something in. */
export function MusicPage() {
  const { data: playlists, error, refetch } = useQuery(playlistsQuery);
  return (
    <>
      <title>{t("{page} · Choosy", { page: t("Your music") })}</title>
      {!playlists?.length && (
        <PageHead title={t("Your music")}>
          <ImportButton />
        </PageHead>
      )}
      {error && !playlists ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !playlists ? (
        <MusicSkeleton />
      ) : playlists.length === 0 ? (
        <EmptyState icon={<MusicIcon />} title={t("Nothing here yet")} action={<Link to="/" className={buttonVariants({ variant: "secondary" })}>{t("Pick albums")}</Link>}>
          {t("The albums and playlists you rank will be here.")}
        </EmptyState>
      ) : (
        <Music playlists={playlists} />
      )}
    </>
  );
}

function ImportButton() {
  const { openImport } = useShell();
  return (
    <Button variant="secondary" onClick={() => openImport()}>
      <PlusIcon /> {t("Import")}
    </Button>
  );
}

const ANY_STATUS = phrase("Any progress");

function Music({ playlists }: { playlists: Playlist[] }) {
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  // The field has its own copy: the address follows a little late.
  const [typed, setTyped] = useState(filters.search);
  const show = (change: Partial<Filters>) =>
    setParams(writeFilters({ ...filters, search: typed, ...change }), { replace: true, preventScrollReset: true });
  const view = usePreference("musicView");

  const { status } = filters;
  const sought = useDebounced(typed.trim(), 250);
  const { data: songs } = useQuery({ ...songSearchQuery(sought), enabled: sought !== "", placeholderData: keepPreviousData });
  const heard = sought && typed.trim() ? (songs ?? []) : [];
  const kinds = byKind(playlists).map(({ title, items }) => ({ title, value: items[0]!.kind }));
  // Someone who has only playlists sees them, whatever the address says.
  const kind = (kinds.find((k) => k.value === filters.kind) ?? kinds[0]!).value;
  const matching = found(playlists, useDeferredValue(typed));
  const ofKind = matching.filter((p) => p.kind === kind);
  const ofStatus = matching.filter((p) => !status || STATUSES[status].has(p));
  const shown = sorted(ofStatus.filter((p) => p.kind === kind), filters);
  const sortBy = (sort: Sort) => show({ sort, reversed: sort === filters.sort && !filters.reversed });

  const statusItems = [null, ...(Object.keys(STATUSES) as Status[])].map((value) => (
    <MenuItem key={value} onClick={() => show({ status: value })} className={cn("justify-between gap-6", value === status && "bg-foreground/8")}>
      {t(value ? STATUSES[value].label : ANY_STATUS)}
      <span className="text-muted-foreground tabular-nums">{compact(value ? ofKind.filter(STATUSES[value].has).length : ofKind.length)}</span>
    </MenuItem>
  ));
  const sortItems = (Object.keys(SORTS) as Sort[]).map((s) => (
    // Open after a choice: the same one again turns the list round.
    <MenuItem key={s} closeOnClick={s !== filters.sort} onClick={() => sortBy(s)} className={cn("justify-between", s === filters.sort && "bg-foreground/8")}>
      {t(SORTS[s].label)} {s === filters.sort && <Arrow {...filters} />}
    </MenuItem>
  ));

  return (
    <>
      <PageHead title={t("Your music")}>
        <SearchField
          label={t("Search your music")}
          placeholder={t("Title, artist or song")}
          value={typed}
          onChange={(search) => {
            setTyped(search);
            show({ search });
          }}
          className="max-sm:order-last max-sm:w-full sm:w-60"
        />
        <ImportButton />
      </PageHead>
      <div className={cn("mb-4 flex items-center gap-4", view === "list" && "md:mb-1")}>
        {kinds.length > 1 && (
          <Tabs label={t("Kind")} className="mb-0 min-w-0">
            {kinds.map(({ value, title }) => (
              <Tab key={title} to={{ search: String(new URLSearchParams(writeFilters({ ...filters, search: typed, kind: value }))) }} active={kind === value}>
                {title}{" "}
                <span className="ml-0.5 text-sm font-medium tabular-nums opacity-60">
                  {ofStatus.filter((p) => p.kind === value).length}
                </span>
              </Tab>
            ))}
          </Tabs>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Menu>
            <MenuTrigger render={<Button variant="ghost" size="sm" className="max-md:hidden" />}>
              {t(status ? STATUSES[status].label : ANY_STATUS)} <ChevronDownIcon />
            </MenuTrigger>
            <MenuContent>{statusItems}</MenuContent>
          </Menu>
          {/* The header of the list sorts it. */}
          {view === "covers" && (
            <Menu>
              <MenuTrigger render={<Button variant="ghost" size="sm" className="max-md:hidden" />}>
                <span className="sr-only">{t("Sort by")}</span> {t(SORTS[filters.sort].label)} <Arrow {...filters} />
              </MenuTrigger>
              <MenuContent>{sortItems}</MenuContent>
            </Menu>
          )}
          {/* Both in one where there is no room, nor a header. */}
          <Menu>
            <MenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t("Filter and sort")} className="relative md:hidden" />}>
              <ListFilterIcon />
              {status && <span className="absolute top-1 right-1 size-2 rounded-full bg-primary" />}
            </MenuTrigger>
            <MenuContent>
              {statusItems}
              <div className="mx-3 my-1.5 border-t" />
              {sortItems}
            </MenuContent>
          </Menu>
          <ViewButton view="list" current={view} label={t("List")}>
            <ListIcon />
          </ViewButton>
          <ViewButton view="covers" current={view} label={t("Covers")}>
            <LayoutGridIcon />
          </ViewButton>
        </div>
      </div>

      {shown.length === 0 && heard.length === 0 && <p className="py-12 text-center text-muted-foreground">{typed ? t("Nothing matches “{text}”.", { text: typed }) : t("Nothing here.")}</p>}
      {shown.length > 0 && (
        <section aria-label={byKind(shown)[0]!.title} className="mb-8">
          {view === "covers" ? (
            <ul className={COVERS}>
              {shown.map((p) => (
                <PlaylistCard key={p.playlist_id} playlist={p} detail={authorOf(p)} />
              ))}
            </ul>
          ) : (
            <>
              <Header {...filters} onSort={sortBy} />
              <Rows items={shown} />
            </>
          )}
        </section>
      )}
      {heard.length > 0 && <Songs songs={heard} playlists={playlists} />}
    </>
  );
}

/** The songs of that name, each with its place where it is ranked. */
function Songs({ songs, playlists }: { songs: SongFound[]; playlists: Playlist[] }) {
  return (
    <section aria-label={t("Songs")} className="mb-8">
      <h2 className="mb-3 text-xl">{t("Songs")}</h2>
      <ul>
        {songs.map((song) => {
          const playlist = playlists.find((p) => p.playlist_id === song.playlist_id);
          return (
            playlist && (
              <li key={`${song.playlist_id} ${song.title}`} className="relative flex items-center gap-3 rounded-xl px-2 py-1 transition-colors hover:bg-foreground/5">
                <Cover src={thumbnail(playlist.picture_med)} className="size-10 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <Link to={`/playlists/${playlist.playlist_id}`} className="block truncate leading-snug font-medium after:absolute after:inset-0 after:rounded-xl">
                    {song.title}
                  </Link>
                  <p className="truncate text-sm leading-snug text-muted-foreground">
                    {t("{artist}, in {title}", { artist: song.artist, title: playlist.title })}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-semibold tabular-nums">{song.place ? nth(song.place) : <span className="font-normal text-muted-foreground">{t("Not ranked yet")}</span>}</span>
              </li>
            )
          );
        })}
      </ul>
    </section>
  );
}

const COVERS = "grid grid-cols-3 gap-x-3 gap-y-5 pt-1 sm:grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] sm:gap-x-4";

const Arrow = ({ sort, reversed }: Pick<Filters, "sort" | "reversed">) =>
  SORTS[sort].down !== reversed ? <ArrowDownIcon aria-label={t("descending")} /> : <ArrowUpIcon aria-label={t("ascending")} />;

type View = "list" | "covers";
function ViewButton({ view, current, label, children }: { view: View; current: View; label: string; children: ReactNode }) {
  return (
    <Tooltip content={label}>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        aria-pressed={view === current}
        onClick={() => preferences.set({ musicView: view })}
        className="aria-pressed:bg-foreground/10 aria-pressed:text-foreground"
      >
        {children}
      </Button>
    </Tooltip>
  );
}

const ROW =
  "grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 px-2 md:grid-cols-[minmax(0,1fr)_10.5rem_3.5rem_2.5rem] xl:grid-cols-[minmax(0,1fr)_12rem_3.5rem_3.5rem_7rem_2.5rem] md:gap-x-5";

function Header({ sort, reversed, onSort }: Pick<Filters, "sort" | "reversed"> & { onSort: (sort: Sort) => void }) {
  const column = (by: Sort, className?: string) => (
    <button
      type="button"
      onClick={() => onSort(by)}
      aria-pressed={by === sort}
      className={cn("flex items-center gap-1 rounded whitespace-nowrap transition-colors hover:text-foreground aria-pressed:text-foreground [&_svg]:size-3", className)}
    >
      {t(SORTS[by].label)} {by === sort && <Arrow sort={sort} reversed={reversed} />}
    </button>
  );
  return (
    <div className={cn(ROW, "border-b py-2 text-xs font-medium text-muted-foreground max-md:hidden")}>
      {/* Level with the titles, after the covers. */}
      <span className="flex gap-4 pl-13">
        {column("title")} {column("artist")}
      </span>
      {column("progress")}
      {column("tracks", "justify-end max-xl:hidden")}
      {column("duels", "justify-end")}
      {column("played", "justify-end max-xl:hidden")}
      <span />
    </div>
  );
}

const FIGURE = "text-right text-sm text-muted-foreground tabular-nums";

const FIRST_ROWS = 20;

/** The first screen at once, the others just after: see the tracks of a playlist. */
function Rows({ items }: { items: Playlist[] }) {
  const drawn = useDeferredValue(items.length, FIRST_ROWS);
  return (
    <ul style={drawn < items.length ? { minHeight: `${items.length * 3}rem` } : undefined}>
      {items.slice(0, drawn).map((p) => (
        <Row key={p.playlist_id} playlist={p} />
      ))}
    </ul>
  );
}

/** There may be hundreds: a search does not draw them again. */
const Row = memo(function Row({ playlist: p }: { playlist: Playlist }) {
  const client = useQueryClient();
  const canRank = p.nb_tracks >= 2;
  return (
    <li className={cn(ROW, "group relative rounded-xl py-1 transition-colors [contain-intrinsic-size:auto_3rem] [content-visibility:auto] hover:bg-foreground/5")}>
      <div className="flex min-w-0 items-center gap-3">
        <RankCover playlist={p} isSmall className="z-10" coverClassName="size-10 rounded-lg" />
        <div className="min-w-0">
          <Link
            to={`/playlists/${p.playlist_id}`}
            {...onIntent(() => prefetchPlaylist(client, p))}
            className="block truncate leading-snug font-medium after:absolute after:inset-0 after:rounded-xl"
          >
            {p.title}
          </Link>
          <p className="truncate text-sm leading-snug text-muted-foreground">
            {p.is_hidden && <HiddenSign iconOnly className="mr-1.5" />}
            {authorOf(p)}
            {p.release_date && <span className="tabular-nums">, {p.release_date.slice(0, 4)}</span>}
          </p>
        </div>
      </div>
      {canRank ? <Progress playlist={p} /> : <span className="max-md:hidden" />}
      <span className={cn(FIGURE, "max-xl:hidden")}>{p.nb_tracks}</span>
      <span className={cn(FIGURE, "max-md:hidden")} data-tip={p.nb_comparisons > 999 ? exact(p.nb_comparisons) : undefined}>
        {p.nb_comparisons > 0 ? compact(p.nb_comparisons) : "–"}
      </span>
      <span className={cn(FIGURE, "truncate max-xl:hidden")}>{p.last_duel_at ? formatDaysAgo(p.last_duel_at) : "–"}</span>
      <div className="relative z-10 flex items-center justify-end">
        <PlaylistMenu playlist={p} />
      </div>
    </li>
  );
});

/** The record, or how much is ranked, with the way to the next one. On a phone, the badge of the covers. */
function Progress({ playlist }: { playlist: Playlist }) {
  const { record, next, progress } = recordOf(playlist);
  return (
    <>
      <RankingBadge playlist={playlist} className="relative size-8 sm:size-9 md:hidden" />
      <div className="flex items-center gap-3 max-md:hidden" data-tip={next && t("Next: {record}", { record: metalOf(next.name) })}>
        <RankingProgress value={progress} towards={next?.name ?? "diamond"} className="flex-1" />
        <span className="flex w-22 shrink-0 items-center gap-1.5 text-sm text-muted-foreground tabular-nums">
          {record ? (
            <>
              <RecordDisc record={record} of={playlist} ranking={playlist.playlist_id} cover={playlist.picture_med} className="size-5 shrink-0" />
              <span className="first-letter:uppercase">{metalOf(record)}</span>
            </>
          ) : (
            percent(progress)
          )}
        </span>
      </div>
    </>
  );
}

function MusicSkeleton() {
  return (
    <div aria-label={t("Loading")}>
      <Skeleton className="mb-5 h-10 rounded-full" />
      {Array.from({ length: 10 }, (_, i) => (
        <Skeleton key={i} className="mb-2 h-11" />
      ))}
    </div>
  );
}
