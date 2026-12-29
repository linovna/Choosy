import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AdminGrowth, AdminOrigins, AdminOverview, AdminVisits, Feedback, Person, ReportedPerson } from "@choosy/shared/api";
import { session } from "@choosy/shared/api";
import { fakeApi, renderApp } from "@/test/render";

const person = (user_id: number, username: string): Person => ({ user_id, code: `${username}code`, username, avatar_design: null, record_skin: null });
const lea = { ...person(1, "lea"), email: "lea@example.com", eyes_skin: null, is_guest: false, is_admin: true, is_suggested: true, visibility: "public" };

const overview: AdminOverview = {
  active: { now: 120, before: 100 },
  accounts: { now: 8, before: 0 },
  duels: { now: 1500, before: 2000 },
  came_back: { now: 0.5, before: 0.4 },
  nb_accounts: 340,
  days: [
    { day: "2026-12-24", active: 12, accounts: 3, duels: 90 },
    { day: "2026-12-25", active: 7, accounts: 1, duels: 41 },
  ],
};
const growth: AdminGrowth = {
  guests: 40,
  guests_playing: 20,
  guests_joining: 4,
  direct_accounts: 2,
  links_sent: 5,
  links_opened: 10,
  links_answered: 3,
  links_joining: 1,
  friendships: 6,
  cohorts: [
    { week: "2026-11-30", people: 10, active: [5, 2] },
    { week: "2026-12-14", people: 3, active: [] },
  ],
};
const nobody: AdminOrigins = { people: { now: 0, before: 0 }, by_app: 0, by_site: 0, countries: [], devices: [] };

let people: ReportedPerson[];
let written: Feedback[];
function setup(over: Record<string, () => unknown> = {}) {
  session.set("t");
  people = [
    {
      person: person(2, "max"),
      is_active: true,
      reports: [
        { reporter: person(3, "zoe"), reason: "harassment", details: "He insists", created_at: new Date().toISOString() },
        { reporter: person(4, "ana"), reason: "spam", details: null, created_at: new Date().toISOString() },
      ],
    },
    { person: person(5, "bob"), is_active: false, reports: [] },
  ];
  written = [
    { feedback_id: 1, kind: "idea", words: "A dark blue theme", app: null, author: person(2, "max"), created_at: new Date().toISOString() },
    { feedback_id: 2, kind: "problem", words: "The sound stops", app: "2.1.0, iPhone19,4", author: null, created_at: new Date().toISOString() },
  ];
  return fakeApi({
    "GET /users/me": () => lea,
    "GET /playlists": () => [],
    "GET /friends": () => ({ friends: [], received: [], sent: [] }),
    "GET /admin/overview": () => overview,
    "GET /admin/growth": () => growth,
    "GET /admin/origins": () => nobody,
    "GET /admin/reports": () => people,
    "GET /admin/feedback": () => written,
    "DELETE /admin/feedback/2": () => ((written = written.slice(0, 1)), null),
    "PUT /admin/suspended/maxcode": () => ((people = people.map((p) => ({ ...p, is_active: false }))), null),
    "DELETE /admin/suspended/bobcode": () => ((people = people.slice(0, 1)), null),
    "DELETE /admin/reports/maxcode": () => ((people = people.slice(1)), null),
    ...over,
  });
}

/** The figure of a tile, with what is under it. */
const tile = (label: string) => screen.getByText(label, { selector: "dt, dt button" }).closest("dt")!.nextElementSibling;

test("only those who run Choosy find the pages", async () => {
  const calls = setup({ "GET /users/me": () => ({ ...lea, is_admin: false }) });
  const router = renderApp("/admin/reports");
  await waitFor(() => expect(router.state.location.pathname).toBe("/"));
  expect(calls.some(({ key }) => key.includes("/admin"))).toBe(false);
  await userEvent.click((await screen.findAllByRole("button", { name: "Your account" }))[0]!);
  expect(await screen.findByRole("menuitem", { name: "Settings" })).toBeVisible();
  expect(screen.queryByRole("menuitem", { name: "Admin" })).toBeNull();
});

test("the menu leads to the figures, each with the period before", async () => {
  setup();
  renderApp("/settings");
  await userEvent.click((await screen.findAllByRole("button", { name: "Your account" }))[0]!);
  await userEvent.click(await screen.findByRole("menuitem", { name: "Admin" }));
  await screen.findByText("Came back within a week");
  expect(tile("Active people")).toHaveTextContent("120+20%, 100 before");
  expect(tile("New accounts")).toHaveTextContent("80 before");
  expect(tile("Duels")).toHaveTextContent("1.5K−25%, 2K before");
  expect(tile("Came back within a week")).toHaveTextContent("50%+10 points, 40% before");
  const day = within(screen.getByRole("table", { name: "Duels" })).getByRole("row", { name: "Dec 24 90" });
  expect(day).toBeInTheDocument();
});

test("a figure shows its days with a touch, and puts them away with another", async () => {
  const days = [
    { day: "2026-12-24", value: 30 },
    { day: "2026-12-25", value: 42 },
  ];
  const calls = setup({ "GET /admin/origins": () => ({ ...nobody, people: { now: 72, before: 0 }, by_app: 72 }), "GET /admin/evolution": () => days, "GET /admin/visits": () => ({ is_connected: false, days: [], sources: [], countries: [], devices: [], pages: [] }) });
  renderApp("/admin/visits");
  const visits = await screen.findByRole("button", { name: "Visits" });
  expect(calls.some(({ key }) => key.includes("evolution"))).toBe(false);
  await userEvent.click(visits);
  expect(within(await screen.findByRole("table", { name: "Visits" })).getByRole("row", { name: "Dec 24 30" })).toBeInTheDocument();
  expect(visits).toHaveAttribute("aria-pressed", "true");
  await userEvent.click(visits);
  expect(screen.queryByRole("table", { name: "Visits" })).toBeNull();
});

test("the share of those who came back takes the place of the first chart", async () => {
  setup({ "GET /admin/evolution": () => [{ day: "2026-12-24", value: null }, { day: "2026-12-25", value: 0.5 }] });
  renderApp("/admin");
  await userEvent.click(await screen.findByRole("button", { name: "Came back within a week" }));
  const table = await screen.findByRole("table", { name: "Came back within a week" });
  expect(within(table).getByRole("row", { name: "Dec 24 –" })).toBeInTheDocument();
  expect(within(table).getByRole("row", { name: "Dec 25 50%" })).toBeInTheDocument();
  expect(screen.getByRole("table", { name: "Active people" })).toBeInTheDocument();
});

test("the period stays from one tab to the next", async () => {
  const asked: string[] = [];
  setup();
  const answer = fetch;
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => (asked.push(url), answer(url, init)));
  const router = renderApp("/admin");
  await userEvent.click(await screen.findByRole("button", { name: "Last 30 days" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Last 90 days" }));
  await waitFor(() => expect(asked).toContain("/api/v1/admin/overview?days=90"));
  await userEvent.click(screen.getByRole("link", { name: "Growth" }));
  const table = await screen.findByRole("table");
  expect(router.state.location.search).toBe("?days=90");
  expect(asked).toContain("/api/v1/admin/growth?days=90");
  expect(within(table).getByRole("row", { name: "Nov 30 10 50% 20%" })).toBeInTheDocument();
  expect(screen.getByText("Created an account").parentElement).toHaveTextContent("4 · 10%");
});

test("a report is read, then the person suspended", async () => {
  const calls = setup();
  renderApp("/admin/reports");
  const [max] = within(await screen.findByRole("list", { name: "Reported people" })).getAllByRole("listitem");
  expect(max).toHaveTextContent("He insists");
  expect(screen.getByRole("link", { name: /Reports 1 to read/ })).toBeInTheDocument();
  await userEvent.click(within(max!).getByRole("button", { name: "Suspend" }));
  const dialog = await screen.findByRole("alertdialog", { name: "Suspend max?" });
  expect(calls.some(({ key }) => key.startsWith("PUT"))).toBe(false);
  await userEvent.click(within(dialog).getByRole("button", { name: "Suspend" }));
  expect(await screen.findByText("No report to read")).toBeInTheDocument();
  const suspended = screen.getByRole("list", { name: "Suspended people" });
  expect(suspended).toHaveTextContent("max");
  await userEvent.click(within(suspended).getAllByRole("button", { name: "Restore" })[1]!);
  await waitFor(() => expect(suspended).not.toHaveTextContent("bob"));
});

test("reports without a reason to act are closed; a failure says so", async () => {
  setup({ "DELETE /admin/suspended/bobcode": () => Response.json({ detail: "This account no longer exists" }, { status: 404 }) });
  renderApp("/admin/reports");
  await userEvent.click(await screen.findByRole("button", { name: "Restore" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("This account no longer exists");
  await userEvent.click(screen.getByRole("button", { name: "Close the reports" }));
  expect(await screen.findByText("No report to read")).toBeInTheDocument();
});

test("ideas and problems are read apart, and closed once handled", async () => {
  setup();
  renderApp("/admin/feedback");
  const items = () => within(screen.getByRole("list", { name: "Feedback" })).getAllByRole("listitem");
  await screen.findByText("A dark blue theme");
  expect(screen.getByRole("link", { name: /Feedback 2 to read/ })).toBeInTheDocument();
  expect(items()[0]).toHaveTextContent(/max.*Site.*Idea/);
  await userEvent.click(screen.getByRole("button", { name: "Problems" }));
  expect(items()).toHaveLength(1);
  expect(items()[0]).toHaveTextContent(/A guest.*App 2\.1\.0, iPhone19,4.*The sound stops/);
  await userEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(await screen.findByText("Nothing to read")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "All" }));
  expect(items()).toHaveLength(1);
});

test("the visits need a token, then name countries and sources", async () => {
  let visits: AdminVisits = { is_connected: false, days: [], sources: [], countries: [], devices: [], pages: [] };
  setup({ "GET /admin/visits": () => visits });
  const router = renderApp("/admin/visits");
  expect(await screen.findByRole("link", { name: "Open Vercel" })).toBeInTheDocument();
  visits = {
    is_connected: true,
    days: [{ day: "2026-12-25", visitors: 9, pageviews: 40 }],
    sources: [{ name: "", visitors: 6 }],
    countries: [{ name: "FR", visitors: 9 }],
    devices: [{ name: "mobile", visitors: 7 }],
    pages: [{ name: "/u/:profile", visitors: 4 }],
  };
  await router.navigate("/admin/visits?days=90");
  expect(await screen.findByText("France")).toBeInTheDocument();
  for (const name of ["Directly, or unknown", "Mobile", "/u/:profile", "Vercel keeps the last 30 days only."]) expect(screen.getByText(name)).toBeInTheDocument();
});

test("countries and devices show without Vercel, each with its share", async () => {
  const codes = ["FR", "BE", "CH", "CA", "US", "GB", "ES", "IT", "DE", "MA", "JP", "PT"];
  const origins: AdminOrigins = {
    people: { now: 100, before: 50 },
    by_app: 75,
    by_site: 25,
    countries: [{ name: "", people: 89 }, ...codes.slice(1).map((name) => ({ name, people: 1 }))],
    devices: [
      { name: "iPhone", people: 80, models: [{ name: "iPhone Duo", people: 75 }, { name: "", people: 5 }] },
      { name: "", people: 20, models: [{ name: "", people: 20 }] },
    ],
  };
  setup({ "GET /admin/origins": () => origins, "GET /admin/visits": () => Response.json({ detail: "Vercel does not answer" }, { status: 502 }) });
  renderApp("/admin/visits");
  await screen.findByText("On the app");
  expect(tile("Visits")).toHaveTextContent("100+100%, 50 before");
  expect(tile("On the app")).toHaveTextContent("7575%");
  const countries = within(screen.getByRole("region", { name: "Countries" })).getAllByRole("listitem");
  expect(countries).toHaveLength(11);
  expect(countries[0]).toHaveTextContent("Unknown89 · 89%");
  expect(countries[1]).toHaveTextContent("🇧🇪 Belgium1 · 1%");
  expect(countries[10]).toHaveTextContent("2 others2 · 2%");
  const devices = screen.getByRole("region", { name: "Devices" });
  expect(devices).toHaveTextContent("iPhone80 · 80%iPhone Duo75 · 75%Model not told5 · 5%Unknown20 · 20%");
});

test("what Home shows next: an administrator replaces it, then lets Choosy choose again", async () => {
  let draw = () => {};
  const drawn = new Promise<void>((done) => (draw = done));
  const music = (day: string | null, deezer_id: number, title: string) => ({ day, deezer_id, title, artist: "Someone", album_id: deezer_id, album: title, cover_url: null });
  let next = { ...music("2027-01-04", 2, "Chosen"), is_planned: false };
  const calls = setup({
    "GET /admin/featured/album": () => [{ ...music("2026-12-28", 1, "Shown"), is_planned: false }, next],
    "GET /admin/featured/track": () => [],
    "GET /admin/featured/album/search": () => [music(null, 3, "Found")],
    "PUT /admin/featured/album/2027-01-04": () => ((next = { ...music("2027-01-04", 3, "Found"), is_planned: true }), null),
    "POST /admin/featured/album/2027-01-04/draw": () => drawn.then(() => ((next = { ...music("2027-01-04", 4, "Drawn"), is_planned: false }), null)),
    "DELETE /admin/featured/album/2027-01-04": () => ((next = { ...music("2027-01-04", 2, "Chosen"), is_planned: false }), null),
  });
  renderApp("/admin/featured");
  const albums = within(await screen.findByRole("region", { name: "Album of the week" }));
  expect(albums.getAllByRole("listitem").map((row) => row.textContent)).toEqual(["This weekShownSomeoneReplace", "Jan 4ChosenSomeoneReplace"]);
  await userEvent.click(albums.getByRole("button", { name: "Replace Chosen" }));
  await userEvent.type(screen.getByRole("searchbox"), "fou");
  await userEvent.click(await screen.findByRole("button", { name: /^Found/ }));
  expect(await albums.findByText("Jan 4 · Planned")).toBeInTheDocument();
  expect(calls).toContainEqual({ key: "PUT /admin/featured/album/2027-01-04", body: { deezer_id: 3 } });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await userEvent.click(albums.getByRole("button", { name: "Let Choosy choose instead of Found" }));
  expect(await albums.findByText("Chosen")).toBeInTheDocument();
  await userEvent.click(albums.getByRole("button", { name: "Reroll Chosen" }));
  // The spinner takes the place of the icon: beside it, it would push it.
  const reroll = albums.getByRole("button", { name: "Reroll Chosen" });
  await waitFor(() => expect(reroll).toHaveAttribute("aria-busy", "true"));
  expect(reroll.querySelectorAll("svg")).toHaveLength(1);
  draw();
  expect(await albums.findByText("Drawn")).toBeInTheDocument();
});
