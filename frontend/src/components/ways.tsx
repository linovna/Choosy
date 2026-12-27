import { Link } from "react-router";
import { cn } from "@/lib/cn";
import { onIntent } from "@/lib/intent";

interface Way {
  to: string;
  name: string;
  active: boolean;
  /** Loads what it shows, once the mouse rests on it. */
  load?: () => void;
}

/** The ways to look at a ranking which is itself behind a tab. */
export function Ways({ label, ways }: { label: string; ways: Way[] }) {
  return (
    <nav aria-label={label} className="-ml-1.5 flex gap-1">
      {ways.map(({ to, name, active, load }) => (
        <Link
          key={to}
          to={to}
          aria-current={active ? "page" : undefined}
          replace
          preventScrollReset
          {...(load && onIntent(load))}
          className={cn("rounded-full px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground", active && "bg-foreground/12 text-foreground")}
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}
