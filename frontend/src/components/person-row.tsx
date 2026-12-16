import type { ReactNode } from "react";
import { Link } from "react-router";
import { Avatar, profilePath } from "@/components/avatar";
import type { Person } from "@/lib/api";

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

/** Someone in a list. */
export function PersonRow({ person, detail, to = profilePath(person.username), onOpen, children }: PersonRowProps) {
  return (
    <li className="flex items-center gap-3 py-2">
      <Link to={to} onClick={onOpen} className="group flex min-w-0 flex-1 items-center gap-3">
        <Avatar person={person} className="size-10" />
        <span className="min-w-0">
          <span className="block truncate font-medium group-hover:underline">{person.username}</span>
          {detail && <span className="block truncate text-sm text-muted-foreground">{detail}</span>}
        </span>
      </Link>
      {children}
    </li>
  );
}
