import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownIcon, ArrowUpIcon, ChevronDownIcon, LayoutGridIcon, ListFilterIcon, ListIcon, MusicIcon, PlusIcon, UsersIcon } from "lucide-react";
import { memo, useDeferredValue, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { useShell } from "@/components/app-shell";
import { EmptyState, ErrorState, RankingProgress, Skeleton } from "@/components/feedback";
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
import type { Playlist } from "@/lib/api";
import { cn } from "@/lib/cn";
import { compact, exact, formatDaysAgo, percent } from "@/lib/format";
import { onIntent } from "@/lib/intent";
import { authorOf, byKind } from "@/lib/kinds";
import { found, readFilters, sorted, SORTS, STATUSES, writeFilters, type Filters, type Sort, type Status } from "@/lib/music-list";
import { preferences, usePreference } from "@/lib/preferences";
import { playlistsQuery, prefetchPlaylist } from "@/lib/queries";
import { recordOf } from "@/lib/ranking";

/** Everything one ranks, with its figures: to look over, to sort, and to find something in. */
export function MusicPage() {
  const { data: playlists, error, refetch } = useQuery(playlistsQuery);
  return (
    <>
      <title>Your music · Choosy</title>
      {!playlists?.length && (
        <div className="flex items-center justify-between gap-4 pt-4 pb-5 lg:pt-0">
          <h1 className="text-3xl">Your music</h1>
          <ImportButton />
        </div>
      )}
      {error && !playlists ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !playlists ? (
        <MusicSkeleton />
      ) : playlists.length === 0 ? (
        <EmptyState icon={<MusicIcon />} title="Nothing here yet" action={<Link to="/" className={buttonVariants({ variant: "secondary" })}>Pick albums</Link>}>
          The albums and playlists you rank will be here.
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
    <Button variant="secondary" onClick={openImport}>
      <PlusIcon /> Import
    </Button>
  );
}

const ANY_STATUS = "Any progress";

function Music({ playlists }: { playlists: Playlist[] }) {
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  // The field has its own copy: the address follows a little late.
  const [typed, setTyped] = useState(filters.search);
  const show = (change: Partial<Filters>) =>
    setParams(writeFilters({ ...filters, search: typed, ...change }), { replace: true, preventScrollReset: true });
  const view = usePreference("musicView");

  const { kind, status } = filters;
  const matching = found(playlists, useDeferredValue(typed));
  const ofKind = matching.filter((p) => !kind || p.kind === kind);
  const ofStatus = matching.filter((p) => !status || STATUSES[status].has(p));
  const groups = byKind(sorted(ofKind.filter((p) => !status || STATUSES[status].has(p)), filters));
  const hasBoth = byKind(playlists).length > 1;
  const sortBy = (sort: Sort) => show({ sort, reversed: sort === filters.sort && !filters.reversed });

  const statusItems = [null, ...(Object.keys(STATUSES) as Status[])].map((value) => (
    <MenuItem key={value} onClick={() => show({ status: value })} className={cn("justify-between gap-6", value === status && "bg-foreground/8")}>
      {value ? STATUSES[value].label : ANY_STATUS}
      <span className="text-muted-foreground tabular-nums">{compact(value ? ofKind.filter(STATUSES[value].has).length : ofKind.length)}</span>
    </MenuItem>
  ));
  const sortItems = (Object.keys(SORTS) as Sort[]).map((s) => (
    // Open after a choice: the same one again turns the list round.
    <MenuItem key={s} closeOnClick={s !== filters.sort} onClick={() => sortBy(s)} className={cn("justify-between", s === filters.sort && "bg-foreground/8")}>
      {SORTS[s].label} {s === filters.sort && <Arrow {...filters} />}
    </MenuItem>
  ));

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 pt-4 pb-4 lg:pt-0">
        <h1 className="mr-auto text-3xl">Your music</h1>
        <SearchField
          label="Search your music"
          placeholder="Title or artist"
          value={typed}
          onChange={(search) => {
            setTyped(search);
            show({ search });
          }}
          className="max-sm:order-last max-sm:w-full sm:w-60"
        />
        <ImportButton />
      </div>
      <div className="mb-5 flex items-center gap-4">
        {hasBoth && (
          <Tabs label="Kind" className="mb-0 min-w-0">
            {[{ value: null, title: "All", items: playlists }, ...byKind(playlists).map((k) => ({ ...k, value: k.items[0]!.kind }))].map(({ value, title }) => (
              <Tab key={title} to={{ search: String(new URLSearchParams(writeFilters({ ...filters, search: typed, kind: value }))) }} active={kind === value}>
                {title}{" "}
                <span className="ml-0.5 text-sm font-medium tabular-nums opacity-60 max-sm:hidden">
                  {ofStatus.filter((p) => !value || p.kind === value).length}
                </span>
              </Tab>
            ))}
          </Tabs>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Menu>
            <MenuTrigger render={<Button variant="ghost" size="sm" className="max-md:hidden" />}>
              {status ? STATUSES[status].label : ANY_STATUS} <ChevronDownIcon />
            </MenuTrigger>
            <MenuContent>{statusItems}</MenuContent>
          </Menu>
          {/* The header of the list sorts it. */}
          {view === "covers" && (
            <Menu>
              <MenuTrigger render={<Button variant="ghost" size="sm" className="max-md:hidden" />}>
                <span className="sr-only">Sort by</span> {SORTS[filters.sort].label} <Arrow {...filters} />
              </MenuTrigger>
              <MenuContent>{sortItems}</MenuContent>
            </Menu>
          )}
          {/* Both in one where there is no room, nor a header. */}
          <Menu>
            <MenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Filter and sort" className="relative md:hidden" />}>
              <ListFilterIcon />
              {status && <span className="absolute top-1 right-1 size-2 rounded-full bg-primary" />}
            </MenuTrigger>
            <MenuContent>
              {statusItems}
              <div className="mx-3 my-1.5 border-t" />
              {sortItems}
            </MenuContent>
          </Menu>
          <ViewButton view="list" current={view} label="List">
            <ListIcon />
          </ViewButton>
          <ViewButton view="covers" current={view} label="Covers">
            <LayoutGridIcon />
          </ViewButton>
        </div>
      </div>

      {groups.length === 0 && <p className="py-12 text-center text-muted-foreground">{typed ? `Nothing matches “${typed}”.` : "Nothing here."}</p>}
      {groups.map(({ title, items }, i) => (
        <section key={title} aria-label={title} className="mb-8">
          {hasBoth && !kind && (
            <h2 className="mb-2 text-xl">
              {title} <span className="ml-1 font-sans text-sm font-medium text-muted-foreground tabular-nums">{items.length}</span>
            </h2>
          )}
          {view === "covers" ? (
            <ul className={COVERS}>
              {items.map((p) => (
                <PlaylistCard key={p.playlist_id} playlist={p} detail={authorOf(p)} />
              ))}
            </ul>
          ) : (
            <>
              {i === 0 && <Header {...filters} onSort={sortBy} />}
              <Rows items={items} />
            </>
          )}
        </section>
      ))}
    </>
  );
}

const COVERS = "grid grid-cols-3 gap-x-3 gap-y-5 pt-1 sm:grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] sm:gap-x-4";

const Arrow = ({ sort, reversed }: Pick<Filters, "sort" | "reversed">) =>
  SORTS[sort].down !== reversed ? <ArrowDownIcon aria-label="descending" /> : <ArrowUpIcon aria-label="ascending" />;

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
      {SORTS[by].label} {by === sort && <Arrow sort={sort} reversed={reversed} />}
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
            {p.nb_members > 0 && <UsersIcon className="mr-1.5 inline size-3.5 align-[-0.125em]" aria-label="Shared" />}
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
      <RankingBadge playlist={playlist} className="relative bg-transparent shadow-none md:hidden" />
      <div className="flex items-center gap-3 max-md:hidden" data-tip={next && `Next: ${next.name}`}>
        <RankingProgress value={progress} towards={next?.name ?? "diamond"} className="flex-1" />
        <span className="flex w-22 shrink-0 items-center gap-1.5 text-sm text-muted-foreground tabular-nums">
          {record ? (
            <>
              <RecordDisc record={record} ranking={playlist.playlist_id} className="size-5 shrink-0" />
              <span className="first-letter:uppercase">{record}</span>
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
    <div aria-label="Loading">
      <Skeleton className="mb-5 h-10 rounded-full" />
      {Array.from({ length: 10 }, (_, i) => (
        <Skeleton key={i} className="mb-2 h-11" />
      ))}
    </div>
  );
}
