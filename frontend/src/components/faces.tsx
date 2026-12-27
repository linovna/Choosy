import type { ReactNode } from "react";
import { Avatar } from "@/components/avatar";
import type { Person } from "@choosy/shared/api";

/** A few friends, then what they did, on one line. */
export function Faces({ people, children }: { people: Person[]; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5" data-tip={people.length > 1 ? people.map((p) => p.username).join(", ") : undefined}>
      <span className="flex shrink-0 -space-x-1.5">
        {people.map((person) => (
          <Avatar key={person.user_id} person={person} className="size-5 ring-2 ring-page" />
        ))}
      </span>
      <span className="truncate">{children}</span>
    </span>
  );
}
