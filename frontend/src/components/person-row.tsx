import type { ReactNode } from "react";
import { Link } from "react-router";
import { Avatar, profilePath } from "@/components/avatar";

interface PersonRowProps {
  username: string;
  detail?: ReactNode;
  /** When the profile is opened: closes the dialog the row is in. */
  onOpen?: () => void;
  /** Buttons at the end of the row. */
  children?: ReactNode;
}

/** Someone in a list: the name leads to the profile. */
export function PersonRow({ username, detail, onOpen, children }: PersonRowProps) {
  return (
    <li className="flex items-center gap-3 py-2">
      <Link to={profilePath(username)} onClick={onOpen} className="group flex min-w-0 flex-1 items-center gap-3">
        <Avatar name={username} className="size-10" />
        <span className="min-w-0">
          <span className="block truncate font-medium group-hover:underline">{username}</span>
          {detail && <span className="block truncate text-sm text-muted-foreground">{detail}</span>}
        </span>
      </Link>
      {children}
    </li>
  );
}
