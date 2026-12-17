import type { MouseEvent, ReactNode } from "react";
import { Link } from "react-router";
import { Avatar, profilePath } from "@/components/avatar";
import type { Person } from "@/lib/api";
import { cn } from "@/lib/cn";
import { isWide } from "@/lib/wide-screen";

interface PersonRowProps {
  person: Person;
  detail?: ReactNode;
  /** Where the name leads; to the profile by default. */
  to?: string;
  /** When the name is followed: closes the dialog the row is in. */
  onOpen?: () => void;
  /** On a large screen, shows the person next to the list instead of leaving the page. */
  onPreview?: () => void;
  /** The one shown there. */
  current?: boolean;
  /** Buttons at the end of the row. */
  children?: ReactNode;
}

/** A small screen follows it, and so does a click that asks for another tab. */
const previewInstead = (preview: () => void) => (event: MouseEvent) => {
  if (!isWide() || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  preview();
};

/** Someone in a list. The whole row is the link, and its highlight goes 0.75rem past the list on each side: a list that scrolls leaves it that room. */
export function PersonRow({ person, detail, to = profilePath(person.username), onOpen, onPreview, current = false, children }: PersonRowProps) {
  return (
    <li
      className={cn(
        "relative -mx-3 flex items-center gap-3 rounded-2xl px-3 py-2 transition-colors",
        // Over the lighter surface of a dialog, 5% would hardly show.
        current || !onPreview ? "hover:bg-foreground/10" : "hover:bg-foreground/5",
        current && "bg-foreground/10",
      )}
    >
      <Link
        to={to}
        onClick={onPreview ? previewInstead(onPreview) : onOpen}
        aria-current={current || undefined}
        className="flex min-w-0 flex-1 items-center gap-3 after:absolute after:inset-0 after:rounded-2xl"
      >
        <Avatar person={person} className="size-10" />
        <span className="min-w-0">
          <span className="block truncate font-medium">{person.username}</span>
          {detail && <span className="block truncate text-sm text-muted-foreground">{detail}</span>}
        </span>
      </Link>
      {children && <div className="relative z-10 flex items-center gap-1">{children}</div>}
    </li>
  );
}
