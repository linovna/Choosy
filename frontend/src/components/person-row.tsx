import type { ReactNode } from "react";
import { Link } from "react-router";
import { Avatar } from "@/components/avatar";
import type { Person } from "@choosy/shared/api";
import { profilePath } from "@choosy/shared/profile-path";

interface PersonRowProps {
  person: Person;
  detail?: ReactNode;
  /** Where the name leads; to the profile by default. */
  to?: string;
  /** When the name is followed: closes the dialog the row is in. */
  onOpen?: () => void;
  /** Buttons at the end of the row. */
  children?: ReactNode;
}

/** Someone in a list. The whole row is the link, and its highlight goes 0.75rem past the list on each side: a list that scrolls leaves it that room. */
export function PersonRow({ person, detail, to = profilePath(person), onOpen, children }: PersonRowProps) {
  return (
    <li className="relative -mx-3 flex items-center gap-3 rounded-2xl px-3 py-2 transition-colors hover:bg-foreground/10">
      <Link
        to={to}
        onClick={onOpen}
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
