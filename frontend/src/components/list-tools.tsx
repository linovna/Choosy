import { t } from "@choosy/shared/i18n";
import { ChevronDownIcon, LayoutGridIcon, ListFilterIcon, ListIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuTrigger } from "@/components/ui/menu";
import { Tooltip } from "@/components/ui/tooltip";
import { preferences, usePreference, type Preferences } from "@/lib/preferences";

type ViewName = "musicView" | "groupView";
type View = Preferences[ViewName];

interface ListToolsProps {
  /** Which list: each keeps its own view, in this browser. */
  name: ViewName;
  /** Only some of them. Without it, there is nothing to choose from. */
  filter?: { label: string; isOn: boolean; items: ReactNode };
  sort: { label: ReactNode; items: ReactNode };
  /** As lines, the header of the list sorts it. */
  hasHeader?: boolean;
}

/** At the top right of a long list: which ones, in what order, and as lines or as covers. */
export function ListTools({ name, filter, sort, hasHeader = false }: ListToolsProps) {
  const view = usePreference(name);
  return (
    <div className="ml-auto flex shrink-0 items-center gap-1">
      {filter && (
        <Menu>
          <MenuTrigger render={<Button variant="ghost" size="sm" className="max-md:hidden" />}>
            {filter.label} <ChevronDownIcon />
          </MenuTrigger>
          <MenuContent>{filter.items}</MenuContent>
        </Menu>
      )}
      {!(hasHeader && view === "list") && (
        <Menu>
          <MenuTrigger render={<Button variant="ghost" size="sm" className="max-md:hidden" />}>
            <span className="sr-only">{t("Sort by")}</span> {sort.label}
          </MenuTrigger>
          <MenuContent>{sort.items}</MenuContent>
        </Menu>
      )}
      {/* Both in one where there is no room, nor a header. */}
      <Menu>
        <MenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t("Filter and sort")} className="relative md:hidden" />}>
          <ListFilterIcon />
          {filter?.isOn && <span className="absolute top-1 right-1 size-2 rounded-full bg-primary" />}
        </MenuTrigger>
        <MenuContent>
          {filter && (
            <>
              {filter.items}
              <div className="mx-3 my-1.5 border-t" />
            </>
          )}
          {sort.items}
        </MenuContent>
      </Menu>
      <ViewButton name={name} view="list" current={view} label={t("List")}>
        <ListIcon />
      </ViewButton>
      <ViewButton name={name} view="covers" current={view} label={t("Covers")}>
        <LayoutGridIcon />
      </ViewButton>
    </div>
  );
}

function ViewButton({ name, view, current, label, children }: { name: ViewName; view: View; current: View; label: string; children: ReactNode }) {
  return (
    <Tooltip content={label}>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        aria-pressed={view === current}
        onClick={() => preferences.set({ [name]: view })}
        className="aria-pressed:bg-foreground/10 aria-pressed:text-foreground"
      >
        {children}
      </Button>
    </Tooltip>
  );
}

/** A wall of covers, as wide as the page. */
export const COVERS = "grid grid-cols-3 gap-x-3 gap-y-5 pt-1 sm:grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] sm:gap-x-4";
