import { createContext, use, useEffect, useRef, useState, type ReactNode } from "react";
import { Answer } from "@/components/admin-answer";
import { DayColumns, Tile, type TileProps } from "@/components/admin-charts";
import { Skeleton } from "@/components/feedback";
import { usePeriod } from "@/lib/admin";
import type { AdminDayFigure, AdminFigureName } from "@choosy/shared/api";
import { adminEvolutionQuery } from "@choosy/shared/queries";

/** The name of each figure, and what it counts each day. */
const FIGURES: Record<AdminFigureName, { name: string; unit: string }> = {
  active: { name: "Active people", unit: "People with an account" },
  accounts: { name: "New accounts", unit: "Accounts" },
  duels: { name: "Duels", unit: "Duels, with those of guests" },
  came_back: { name: "Came back within a week", unit: "Share of the accounts of seven days, once their week is over" },
  guests: { name: "Tried Choosy", unit: "Guests, by the day they arrived" },
  guests_playing: { name: "Played a duel", unit: "Guests, by the day they arrived" },
  guests_joining: { name: "Accounts from guests", unit: "Accounts, by the day the guest arrived" },
  direct_accounts: { name: "Accounts created directly", unit: "Accounts" },
  links_sent: { name: "Links created", unit: "Links" },
  links_opened: { name: "People who started from a link", unit: "People" },
  links_answered: { name: "Answered a link", unit: "People, by the day they started" },
  links_joining: { name: "Accounts from links", unit: "Accounts, by the day the link was opened" },
  friendships: { name: "New friendships", unit: "Friendships" },
  nb_albums: { name: "Albums being ranked", unit: "Rankings, by the day they were added" },
  nb_playlists: { name: "Playlists being ranked", unit: "Rankings, by the day they were added" },
  nb_finished: { name: "Of them, finished", unit: "Rankings, by the day they were added" },
  visits: { name: "Visits", unit: "People" },
  by_app: { name: "On the app", unit: "People" },
  by_site: { name: "On the site", unit: "People" },
  all_duels: { name: "Duels since the beginning", unit: "Duels, all those up to that day" },
};

interface Choice {
  chosen: AdminFigureName | null;
  choose: (figure: AdminFigureName) => void;
}
const Chosen = createContext<Choice>({ chosen: null, choose: () => undefined });

/** What a touch on a figure does to its button: `Tile` and `Bars` spread it. */
export function useFigure(figure: AdminFigureName) {
  const { chosen, choose } = use(Chosen);
  return { "aria-pressed": chosen === figure, onClick: () => choose(figure) };
}

/** A figure whose days show with a touch. */
export function FigureTile({ figure, ...tile }: Omit<TileProps, "label" | "button"> & { figure: AdminFigureName }) {
  return <Tile label={FIGURES[figure].name} button={useFigure(figure)} {...tile} />;
}

/** The days of a figure. `days`: already there. */
export function Evolution({ figure, days: known }: { figure: AdminFigureName; days?: AdminDayFigure[] }) {
  const [period] = usePeriod();
  const { name, unit } = FIGURES[figure];
  const draw = (days: AdminDayFigure[]) => <DayColumns title={name} unit={unit} days={days} isShare={figure === "came_back"} />;
  if (known) return draw(known);
  return (
    <Answer key={figure} query={adminEvolutionQuery(figure, period)} waiting={<Skeleton className="h-96 rounded-3xl" />}>
      {draw}
    </Answer>
  );
}

/** Figures, and under them the days of the one that is touched, until it is touched again. */
export function Figures({ children }: { children: ReactNode }) {
  const [chosen, setChosen] = useState<AdminFigureName | null>(null);
  const shown = useRef<HTMLDivElement>(null);
  // On a phone, it may open under what is on screen.
  useEffect(() => {
    if (chosen) shown.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [chosen]);
  return (
    <Chosen value={{ chosen, choose: (figure) => setChosen(figure === chosen ? null : figure) }}>
      {children}
      {chosen && (
        <div ref={shown} className="min-h-96 scroll-my-24">
          <Evolution figure={chosen} />
        </div>
      )}
    </Chosen>
  );
}

/** Figures of which one always has its days shown, `chosen`. */
export function OneFigure({ chosen, onChoose, children }: { chosen: AdminFigureName; onChoose: (figure: AdminFigureName) => void; children: ReactNode }) {
  return <Chosen value={{ chosen, choose: onChoose }}>{children}</Chosen>;
}
