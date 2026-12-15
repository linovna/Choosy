import type { Person } from "@/lib/api";
import { cn } from "@/lib/cn";

const SHOWN = 4;

/** A username can hold any character. */
export const profilePath = (username: string) => `/u/${encodeURIComponent(username)}`;

/** First letter of a name in a circle. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full bg-primary/25 font-display font-extrabold text-primary-text",
        className,
      )}
      aria-hidden
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

/** A few people side by side, and how many more. */
export function AvatarStack({ people }: { people: Person[] }) {
  return (
    <span className="flex -space-x-2">
      {people.slice(0, SHOWN).map((p) => (
        // Opaque under the tint, so that the circles do not show through each other.
        <span key={p.user_id} className="rounded-full bg-page ring-2 ring-page" title={p.username}>
          <Avatar name={p.username} className="size-8 text-sm" />
        </span>
      ))}
      {people.length > SHOWN && (
        <span className="grid size-8 place-items-center rounded-full bg-elevated text-xs font-semibold ring-2 ring-page">
          +{people.length - SHOWN}
        </span>
      )}
    </span>
  );
}
