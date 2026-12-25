import { useQuery, type QueryKey, type UseQueryOptions } from "@tanstack/react-query";
import { ChartColumnIcon, ChevronDownIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link, Navigate, Outlet, useLocation } from "react-router";
import { Bars, DayColumns, Panel, Tile, tileOf, Tiles } from "@/components/admin-charts";
import { AdminReports } from "@/components/admin-reports";
import { Cover } from "@/components/cover";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback";
import { PageHead } from "@/components/page-head";
import { Button, buttonVariants } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { Tab, Tabs } from "@/components/ui/tabs";
import { PERIODS, periodName, usePeriod } from "@/lib/admin";
import type { AdminCohort, AdminPeopleShare, AdminVisitShare } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { exact, formatDaysAgo, formatShortDay, percent, plural } from "@choosy/shared/format";
import { adminGrowthQuery, adminMusicQuery, adminOriginsQuery, adminOverviewQuery, adminReportsQuery, adminSystemQuery, adminVisitsQuery, useMe } from "@choosy/shared/queries";

const TABS = { "": "Overview", growth: "Growth", music: "Music", visits: "Visits", reports: "Reports", system: "System" };
/** These say how things are now. */
const WITHOUT_PERIOD = ["reports", "system"];

/** For the people who run Choosy: the API answers nobody else. */
export function AdminPage() {
  const { data: me } = useMe();
  const { pathname, search } = useLocation();
  const [days, setDays] = usePeriod();
  const { data: reported } = useQuery({ ...adminReportsQuery, enabled: me?.is_admin === true });
  if (!me) return null;
  if (!me.is_admin) return <Navigate to="/" replace />;
  const current = pathname.split("/")[2] ?? "";
  const waiting = reported?.filter((p) => p.is_active).length ?? 0;
  return (
    <>
      <title>Admin · Choosy</title>
      <PageHead title="Admin">
        {!WITHOUT_PERIOD.includes(current) && (
          <Menu>
            <MenuTrigger render={<Button variant="secondary" size="sm" />}>
              {periodName(days)} <ChevronDownIcon />
            </MenuTrigger>
            <MenuContent>
              {PERIODS.map((n) => (
                <MenuItem key={n} onClick={() => setDays(n)} className={cn(n === days && "bg-foreground/8")}>
                  {periodName(n)}
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        )}
      </PageHead>
      <Tabs label="Admin">
        {Object.entries(TABS).map(([path, name]) => (
          <Tab key={path} to={{ pathname: path ? `/admin/${path}` : "/admin", search }} active={path === current}>
            {name}{" "}
            {path === "reports" && waiting > 0 && (
              <span className="ml-1 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground tabular-nums">
                {waiting} <span className="sr-only">to read</span>
              </span>
            )}
          </Tab>
        ))}
      </Tabs>
      <Outlet />
    </>
  );
}

/** While the figures of another period arrive, those shown stay. */
function Answer<T, K extends QueryKey>({ query, children }: { query: UseQueryOptions<T, Error, T, K>; children: (data: T) => ReactNode }) {
  const { data, error, refetch, isPlaceholderData } = useQuery({ ...query, placeholderData: (before) => before });
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data)
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-32 rounded-3xl" />
        <Skeleton className="h-96 rounded-3xl" />
      </div>
    );
  return <div className={cn("flex flex-col gap-3 transition-opacity sm:gap-4", isPlaceholderData && "opacity-50")}>{children(data as T)}</div>;
}

export function AdminOverview() {
  const [days] = usePeriod();
  return (
    <Answer query={adminOverviewQuery(days)}>
      {(data) => {
        const of = (name: "active" | "accounts" | "duels") => data.days.map((d) => ({ day: d.day, value: d[name] }));
        return (
          <>
            <Tiles>
              <Tile label="Active people" {...tileOf(data.active)} />
              <Tile label="New accounts" {...tileOf(data.accounts)} />
              <Tile label="Duels" {...tileOf(data.duels)} />
              <Tile label="Came back within a week" {...tileOf(data.came_back)} isShare />
            </Tiles>
            <DayColumns title="Active people" unit="People with an account" days={of("active")} />
            <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
              <DayColumns title="Duels" unit="Duels, with those of guests" days={of("duels")} />
              <DayColumns title="New accounts" unit={`Accounts, ${exact(data.nb_accounts)} in all`} days={of("accounts")} />
            </div>
          </>
        );
      }}
    </Answer>
  );
}

const shareOf = (part: number, whole: number) => (whole > 0 ? percent(part / whole) : undefined);

export function AdminGrowth() {
  const [days] = usePeriod();
  return (
    <Answer query={adminGrowthQuery(days)}>
      {(data) => (
        <>
          <Tiles>
            <Tile label="Accounts from guests" value={data.guests_joining} />
            <Tile label="Accounts created directly" value={data.direct_accounts} />
            <Tile label="Accounts from links" value={data.links_joining} detail="Among those from guests" />
            <Tile label="New friendships" value={data.friendships} />
          </Tiles>
          <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
            <Panel title="Guests">
              <Bars
                bars={[
                  { name: "Tried Choosy", value: data.guests },
                  { name: "Played a duel", value: data.guests_playing, detail: shareOf(data.guests_playing, data.guests) },
                  { name: "Created an account", value: data.guests_joining, detail: shareOf(data.guests_joining, data.guests) },
                ]}
              />
            </Panel>
            <Panel title="Links to compare">
              <Bars
                bars={[
                  { name: "Links created", value: data.links_sent },
                  { name: "People who started from one", value: data.links_opened },
                  { name: "Answered", value: data.links_answered, detail: shareOf(data.links_answered, data.links_opened) },
                ]}
              />
            </Panel>
          </div>
          <Panel title="Who comes back">
            <Cohorts cohorts={data.cohorts} />
          </Panel>
        </>
      )}
    </Answer>
  );
}

function Cohorts({ cohorts }: { cohorts: AdminCohort[] }) {
  const weeks = Math.max(0, ...cohorts.map(({ active }) => active.length));
  if (weeks === 0) return <p className="text-muted-foreground">It takes two weeks after the first accounts.</p>;
  return (
    <div className="-mx-5 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
      <table className="w-full min-w-lg border-separate border-spacing-0.5 text-sm tabular-nums">
        <caption className="sr-only">Share of the accounts of each week that came again, week after week</caption>
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th scope="col" rowSpan={2} className="w-px pr-3 pb-1 text-left align-bottom font-normal whitespace-nowrap">Joined the week of</th>
            <th scope="col" rowSpan={2} className="w-px pr-3 pb-1 text-right align-bottom font-normal">Accounts</th>
            <th scope="colgroup" colSpan={weeks} className="pb-1 text-left font-normal">Came again, that many weeks later</th>
          </tr>
          <tr>
            {Array.from({ length: weeks }, (_, i) => (
              <th key={i} scope="col" className="pb-1 font-normal">{i + 1}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cohorts.map(({ week, people, active }) => (
            <tr key={week}>
              <th scope="row" className="h-9 pr-3 text-left font-normal whitespace-nowrap">{formatShortDay(week)}</th>
              <td className="pr-3 text-right text-muted-foreground">{exact(people)}</td>
              {Array.from({ length: weeks }, (_, i) => {
                const came = active[i];
                if (came === undefined) return <td key={i} />;
                const share = came / people;
                return (
                  <td key={i} className="h-9 rounded-md text-center" data-tip={`${exact(came)} of ${exact(people)}`} style={{ background: `color-mix(in oklab, var(--color-line-1) ${Math.round(share * 90)}%, var(--color-muted))` }}>
                    {percent(share)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminMusic() {
  const [days] = usePeriod();
  return (
    <Answer query={adminMusicQuery(days)}>
      {(data) => (
        <>
          <Tiles>
            <Tile label="Albums being ranked" {...tileOf(data.nb_albums)} />
            <Tile label="Playlists being ranked" {...tileOf(data.nb_playlists)} />
            <Tile label="Of them, finished" {...tileOf(data.nb_finished)} />
          </Tiles>
          <Panel title="Most ranked albums" aside="Public rankings only">
            {data.top.length === 0 && <p className="text-muted-foreground">None in this period.</p>}
            <ol className="grid gap-x-8 lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-5">
              {data.top.map((album, i) => (
                <li key={album.album_id} className="relative -mx-3 flex items-center gap-3 rounded-2xl px-3 py-2 transition-colors hover:bg-foreground/10">
                  <span className="w-5 text-right font-display font-extrabold text-muted-foreground tabular-nums">{i + 1}</span>
                  <Cover src={album.cover_url} className="size-12 rounded-lg" />
                  <Link to={`/albums/${album.album_id}`} className="min-w-0 flex-1 after:absolute after:inset-0">
                    <span className="block truncate font-medium">{album.title}</span>
                    <span className="block truncate text-sm text-muted-foreground">{album.artist}</span>
                  </Link>
                  <span className="text-right text-sm tabular-nums">
                    <span className="block font-semibold">+{exact(album.nb_new)}</span>
                    <span className="block text-muted-foreground">{plural(album.nb_people, "person", "people")}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </>
      )}
    </Answer>
  );
}

const countries = new Intl.DisplayNames("en", { type: "region", fallback: "code" });
const countryOf = (code: string) => (/^[A-Z]{2}$/.test(code) ? (countries.of(code) ?? code) : code);
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The letters of a country, as the two halves of its flag. Where there are no flags, they are read as letters. */
const flagOf = (code: string) => String.fromCodePoint(...[...code].map((letter) => 0x1f1a5 + letter.charCodeAt(0)));
const withFlag = (code: string) => (/^[A-Z]{2}$/.test(code) ? `${flagOf(code)} ${countryOf(code)}` : code || "Unknown");

/** Countries shown one by one; the others together. */
const SHOWN = 10;
/** Safari never tells its model, and Chrome hides that of the phone. */
const UNTOLD = "Model not told";

function PeopleBars({ shares, whole, nameOf }: { shares: AdminPeopleShare[]; whole: number; nameOf: (name: string) => string }) {
  return <Bars bars={shares.map(({ name, people }) => ({ name: nameOf(name), value: people, detail: shareOf(people, whole) }))} of={whole} />;
}

/** The largest ones, then a last one for all the others, whose name says how many they are. */
function largest(shares: AdminPeopleShare[]): AdminPeopleShare[] {
  const others = shares.slice(SHOWN);
  if (others.length < 2) return shares;
  return [...shares.slice(0, SHOWN), { name: `${others.length} others`, people: others.reduce((sum, { people }) => sum + people, 0) }];
}

/** Counted here, whether Vercel answers or not. */
function Origins() {
  const [days] = usePeriod();
  return (
    <Answer query={adminOriginsQuery(days)}>
      {({ people, by_app, by_site, countries, devices }) => {
        const whole = by_app + by_site;
        const nobody = <p className="text-muted-foreground">Nobody yet.</p>;
        return (
          <>
            <Tiles>
              <Tile label="Visits" {...tileOf(people)} />
              <Tile label="On the app" value={by_app} detail={shareOf(by_app, whole)} />
              <Tile label="On the site" value={by_site} detail={shareOf(by_site, whole)} />
            </Tiles>
            <div className="grid items-start gap-3 sm:gap-4 lg:grid-cols-2">
              <Panel title="Countries">{whole === 0 ? nobody : <PeopleBars shares={largest(countries)} whole={whole} nameOf={withFlag} />}</Panel>
              <Panel title="Devices">
                {whole === 0 && nobody}
                <ul className="flex flex-col gap-6">
                  {devices.map(({ name, people: owners, models }) => (
                    <li key={name}>
                      <PeopleBars shares={[{ name, people: owners }]} whole={whole} nameOf={(family) => family || "Unknown"} />
                      {models.some((model) => model.name) && (
                        <div className="mt-4 border-l border-border pl-4">
                          <PeopleBars shares={models} whole={whole} nameOf={(model) => model || UNTOLD} />
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
            <p className="px-1 text-sm text-muted-foreground">
              Each person counts once a day, with or without an account, by the first device they open. A browser does not tell which iPhone it is on, and an iPad often says that it is a Mac.
            </p>
          </>
        );
      }}
    </Answer>
  );
}

export function AdminVisits() {
  return (
    <div className="flex flex-col gap-10">
      <Origins />
      <section aria-labelledby="site-visitors" className="flex flex-col gap-4">
        <h2 id="site-visitors" className="text-2xl">Everyone who saw the site</h2>
        <SiteVisitors />
      </section>
    </div>
  );
}

function SiteVisitors() {
  const [days] = usePeriod();
  return (
    <Answer query={adminVisitsQuery(days)}>
      {(data) => {
        if (!data.is_connected)
          return (
            <EmptyState
              icon={<ChartColumnIcon />}
              title="Visits are counted by Vercel"
              action={
                <a href="https://vercel.com/dashboard" target="_blank" rel="noreferrer" className={buttonVariants({ variant: "secondary" })}>
                  Open Vercel
                </a>
              }
            >
              To see them here, give the server a Vercel token, in <code>ANALYTICS_TOKEN</code>.
            </EmptyState>
          );
        const list = (title: string, shares: AdminVisitShare[], nameOf: (name: string) => string) => (
          <Panel title={title} aside="Visitors">
            {shares.length === 0 ? <p className="text-muted-foreground">Nobody yet.</p> : <Bars bars={shares.map(({ name, visitors }) => ({ name: nameOf(name), value: visitors }))} />}
          </Panel>
        );
        return (
          <>
            <DayColumns title="Visitors" unit="People, with or without an account" days={data.days.map((d) => ({ day: d.day, value: d.visitors }))} />
            {days > 30 && <p className="px-1 text-sm text-muted-foreground">Vercel keeps the last 30 days only.</p>}
            <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
              {list("Where they come from", data.sources, (name) => name || "Directly, or unknown")}
              {list("Countries", data.countries, (name) => countryOf(name) || "Unknown")}
              {list("Devices", data.devices, (name) => capital(name) || "Unknown")}
              {list("Pages", data.pages, (name) => name || "Unknown")}
            </div>
          </>
        );
      }}
    </Answer>
  );
}

const megabytes = (size: number) => (size < 10 ? `${size.toFixed(1)} MB` : `${exact(Math.round(size))} MB`);

export function AdminSystem() {
  return (
    <Answer query={adminSystemQuery}>
      {(data) => (
        <>
          <Tiles>
            <Tile label="Duels since the beginning" value={data.nb_duels} />
            <Tile label="Guests now" value={data.nb_guests} />
            <Tile label="People on the taste map" value={data.tastes_people} detail={data.tastes_learned_at ? `Drawn ${formatDaysAgo(data.tastes_learned_at)}` : "Not drawn yet"} />
          </Tiles>
          {data.database_mb !== null && (
            <Panel title="Database" aside={`${megabytes(data.database_mb)} of ${megabytes(data.database_limit_mb)}`}>
              <Bars
                of={data.database_limit_mb}
                bars={[
                  { name: "In all", value: data.database_mb, text: megabytes(data.database_mb), detail: percent(data.database_mb / data.database_limit_mb) },
                  ...data.tables.map(({ name, megabytes: size }) => ({ name, value: size, text: megabytes(size) })),
                ]}
              />
            </Panel>
          )}
          <p className="px-1 text-sm text-muted-foreground">
            Version {data.version}
            {data.commit && `, ${data.commit}`}
          </p>
        </>
      )}
    </Answer>
  );
}

export { AdminReports };
