import { useQuery } from "@tanstack/react-query";
import { ChartColumnIcon, ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import { Link, Navigate, Outlet, useLocation } from "react-router";
import { Answer } from "@/components/admin-answer";
import { Bars, DayColumns, DeezerColumns, Panel, Tile, tileOf, Tiles } from "@/components/admin-charts";
import { Evolution, Figures, FigureTile, OneFigure, useFigure } from "@/components/admin-evolution";
import { AdminFeatured } from "@/components/admin-featured";
import { AdminFeedback } from "@/components/admin-feedback";
import { AdminReports } from "@/components/admin-reports";
import { Cover } from "@/components/cover";
import { EmptyState } from "@/components/feedback";
import { PageHead } from "@/components/page-head";
import { Button, buttonVariants } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { Tab, Tabs } from "@/components/ui/tabs";
import { PERIODS, periodName, usePeriod } from "@/lib/admin";
import type { AdminCohort, AdminFigureName, AdminGrowth as Growth, AdminPeopleShare, AdminVisitShare } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { compact, exact, formatDaysAgo, formatShortDay, percent, plural } from "@choosy/shared/format";
import { adminDeezerQuery, adminFeedbackQuery, adminGrowthQuery, adminMusicQuery, adminOriginsQuery, adminOverviewQuery, adminReportsQuery, adminSystemQuery, adminVisitsQuery, useMe } from "@choosy/shared/queries";

const TABS = { "": "Overview", growth: "Growth", music: "Music", featured: "Featured", visits: "Visits", reports: "Reports", feedback: "Feedback", system: "System" };
/** These say how things are now. */
const WITHOUT_PERIOD = ["featured", "reports", "feedback", "system"];

/** For the people who run Choosy: the API answers nobody else. */
export function AdminPage() {
  const { data: me } = useMe();
  const { pathname, search } = useLocation();
  const [days, setDays] = usePeriod();
  const { data: reported } = useQuery({ ...adminReportsQuery, enabled: me?.is_admin === true });
  const { data: written } = useQuery({ ...adminFeedbackQuery, enabled: me?.is_admin === true });
  if (!me) return null;
  if (!me.is_admin) return <Navigate to="/" replace />;
  const current = pathname.split("/")[2] ?? "";
  const toRead: Partial<Record<string, number>> = { reports: reported?.filter((p) => p.is_active).length, feedback: written?.length };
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
            {!!toRead[path] && (
              <span className="ml-1 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground tabular-nums">
                {toRead[path]} <span className="sr-only">to read</span>
              </span>
            )}
          </Tab>
        ))}
      </Tabs>
      <Outlet />
    </>
  );
}

export function AdminOverview() {
  const [days] = usePeriod();
  const [chosen, choose] = useState<AdminFigureName>("active");
  return (
    <Answer query={adminOverviewQuery(days)}>
      {(data) => {
        const small = (["active", "duels", "accounts"] as const).filter((name) => name !== chosen);
        const daysOf = (name: AdminFigureName) => (name === "active" || name === "accounts" || name === "duels" ? data.days.map((d) => ({ day: d.day, value: d[name] })) : undefined);
        return (
          <OneFigure chosen={chosen} onChoose={choose}>
            <Tiles>
              <FigureTile figure="active" {...tileOf(data.active)} />
              <FigureTile figure="accounts" {...tileOf(data.accounts)} />
              <FigureTile figure="duels" {...tileOf(data.duels)} />
              <FigureTile figure="came_back" {...tileOf(data.came_back)} isShare />
            </Tiles>
            <Evolution figure={chosen} days={daysOf(chosen)} />
            <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
              {small.map((name) => (
                <Evolution key={name} figure={name} days={daysOf(name)} />
              ))}
            </div>
            <p className="px-1 text-sm text-muted-foreground">{plural(data.nb_accounts, "account")} in all.</p>
          </OneFigure>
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
          <Figures>
            <Tiles>
              <FigureTile figure="guests_joining" value={data.guests_joining} />
              <FigureTile figure="direct_accounts" value={data.direct_accounts} />
              <FigureTile figure="links_joining" value={data.links_joining} detail="Among those from guests" />
              <FigureTile figure="friendships" value={data.friendships} />
            </Tiles>
          </Figures>
          <Figures>
            <Steps data={data} />
          </Figures>
          <Panel title="Who comes back">
            <Cohorts cohorts={data.cohorts} />
          </Panel>
        </>
      )}
    </Answer>
  );
}

/** From trying to staying: each step next to the one before. */
function Steps({ data }: { data: Growth }) {
  const [guests, guestsPlaying, guestsJoining] = [useFigure("guests"), useFigure("guests_playing"), useFigure("guests_joining")];
  const [sent, opened, answered] = [useFigure("links_sent"), useFigure("links_opened"), useFigure("links_answered")];
  return (
    <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
      <Panel title="Guests">
        <Bars
          bars={[
            { name: "Tried Choosy", value: data.guests, button: guests },
            { name: "Played a duel", value: data.guests_playing, detail: shareOf(data.guests_playing, data.guests), button: guestsPlaying },
            { name: "Created an account", value: data.guests_joining, detail: shareOf(data.guests_joining, data.guests), button: guestsJoining },
          ]}
        />
      </Panel>
      <Panel title="Links to compare">
        <Bars
          bars={[
            { name: "Links created", value: data.links_sent, button: sent },
            { name: "People who started from one", value: data.links_opened, button: opened },
            { name: "Answered", value: data.links_answered, detail: shareOf(data.links_answered, data.links_opened), button: answered },
          ]}
        />
      </Panel>
    </div>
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
              <td className="pr-3 text-right text-muted-foreground">{compact(people)}</td>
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
    <div className="flex flex-col gap-3 sm:gap-4">
    <ToDeezer />
    <Answer query={adminMusicQuery(days)}>
      {(data) => (
        <>
          <Figures>
            <Tiles>
              <FigureTile figure="nb_albums" {...tileOf(data.nb_albums)} />
              <FigureTile figure="nb_playlists" {...tileOf(data.nb_playlists)} />
              <FigureTile figure="nb_finished" {...tileOf(data.nb_finished)} />
            </Tiles>
          </Figures>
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
                    <span className="block font-semibold">+{compact(album.nb_new)}</span>
                    <span className="block text-muted-foreground">{plural(album.nb_people, "person", "people")}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </>
      )}
    </Answer>
    </div>
  );
}

/** What Choosy brings to Deezer. */
function ToDeezer() {
  const [days] = usePeriod();
  return <Answer query={adminDeezerQuery(days)}>{(data) => <DeezerColumns {...data} />}</Answer>;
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
            <Figures>
              <Tiles>
                <FigureTile figure="visits" {...tileOf(people)} />
                <FigureTile figure="by_app" value={by_app} detail={shareOf(by_app, whole)} />
                <FigureTile figure="by_site" value={by_site} detail={shareOf(by_site, whole)} />
              </Tiles>
            </Figures>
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
          <Figures>
            <Tiles>
              <FigureTile figure="all_duels" value={data.nb_duels} />
              <Tile label="Guests now" value={data.nb_guests} />
              <Tile label="People on the taste map" value={data.tastes_people} detail={data.tastes_learned_at ? `Drawn ${formatDaysAgo(data.tastes_learned_at)}` : "Not drawn yet"} />
            </Tiles>
          </Figures>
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

export { AdminFeatured, AdminFeedback, AdminReports };
