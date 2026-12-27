import { ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { AvatarStack } from "@/components/avatar";
import type { Person } from "@choosy/shared/api";

interface QuietRowProps {
  icon: ReactNode;
  /** Those it is about, at the end, so that the titles of several rows stay in line. */
  people?: Person[];
  title: string;
  detail?: string;
  /** One of the two. */
  to?: string;
  onClick?: () => void;
}

/** Something else one can do in a window or on a card, under its main button. Its highlight goes 0.75rem past it on each side. */
export function QuietRow({ icon, people = [], title, detail, to, onClick }: QuietRowProps) {
  const className = "-mx-3 flex min-h-14 w-[calc(100%+1.5rem)] items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors hover:bg-foreground/10";
  const content = (
    <>
      <span className="text-muted-foreground [&>svg]:size-5" aria-hidden>
        {icon}
      </span>
      <span className="min-w-0 flex-1 text-sm">
        <span className="block truncate font-semibold">{title}</span>
        {detail && <span className="block truncate text-muted-foreground">{detail}</span>}
      </span>
      {people.length > 0 && (
        <span className="[&_span]:ring-popover" aria-hidden>
          <AvatarStack people={people.slice(0, 3)} />
        </span>
      )}
      <ChevronRightIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </>
  );
  if (to)
    return (
      <Link to={to} className={className}>
        {content}
      </Link>
    );
  return (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  );
}
