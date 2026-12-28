import type { MouseEvent, ReactNode } from "react";
import { Link } from "react-router";
import { Avatar } from "@/components/avatar";
import { Skeleton } from "@/components/feedback";
import { BigMascot } from "@/components/mascot";
import { PocketProfile } from "@/components/profile";
import type { Person } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { percent } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { profilePath } from "@choosy/shared/profile-path";
import { isWide } from "@/lib/wide-screen";

/** People on the left, the one chosen among them on the right. On a small screen, the people alone. */
export const PEOPLE_AND_PREVIEW = "xl:grid xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start xl:gap-10";
const CARDS = "grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] sm:gap-4";

export function PersonCards({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <ul aria-label={label} className={CARDS}>
      {children}
    </ul>
  );
}

interface PersonCardProps {
  person: Person;
  /** Why this person is here, or how compatible we are. */
  detail?: ReactNode;
  /** What there is to say of them, on two lines at most. */
  line?: ReactNode;
  /** On a large screen, shows the person beside the cards instead of leaving the page. */
  onPreview?: () => void;
  /** The one shown there. */
  current?: boolean;
  /** Without a page to open: a guest, someone who has not joined yet. */
  isClosed?: boolean;
  /** One small button, in the corner. */
  corner?: ReactNode;
  /** Buttons at the bottom. */
  children?: ReactNode;
}

/** A small screen follows the link, and so does a click that asks for another tab. */
const previewInstead = (preview: () => void) => (event: MouseEvent) => {
  if (!isWide() || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  preview();
};

/** With room for the face. The whole card leads to the profile. */
export function PersonCard({ person, detail, line, onPreview, current = false, isClosed = false, corner, children }: PersonCardProps) {
  return (
    <li
      className={cn(
        "relative flex min-w-0 flex-col items-center rounded-3xl bg-card px-3 py-4 text-center transition-colors",
        isClosed ? "text-muted-foreground" : "hover:bg-elevated",
        current && "bg-elevated",
      )}
    >
      <Avatar person={person} className={cn("size-18", isClosed && "opacity-50")} />
      {isClosed ? (
        <p data-tip={person.username} className="mt-3 w-full truncate font-semibold">{person.username}</p>
      ) : (
        <Link
          to={profilePath(person)}
          onClick={onPreview && previewInstead(onPreview)}
          aria-current={current || undefined}
          data-tip={person.username}
          className="mt-3 block w-full truncate font-semibold after:absolute after:inset-0 after:rounded-3xl"
        >
          {person.username}
        </Link>
      )}
      {detail && <p className="w-full truncate text-sm text-muted-foreground">{detail}</p>}
      {line && <p className="mt-0.5 line-clamp-2 w-full text-sm text-balance text-muted-foreground">{line}</p>}
      {corner && <div className="absolute top-2 right-2 z-10">{corner}</div>}
      {children && <div className="relative z-10 mt-3 flex items-center gap-1">{children}</div>}
    </li>
  );
}

/** It stays in sight while the page scrolls. Remounted for each person: give it a key. */
export function PersonPreview({ person }: { person: Person }) {
  return (
    <section aria-label={t("Preview of {name}", { name: person.username })} className="sticky top-8 min-w-0 rounded-3xl bg-card">
      <PocketProfile code={person.code} songs className="p-6" />
    </section>
  );
}

/** The eyes in the middle of a page without anyone. */
export function NoOne({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[calc(100dvh-20rem)] flex-col items-center justify-center text-center">
      <BigMascot className="h-20 sm:h-28" />
      <h2 className="mt-8 text-3xl text-balance sm:text-4xl">{title}</h2>
      <div className="mt-3 max-w-md text-balance text-muted-foreground">{children}</div>
    </div>
  );
}

export function PeopleLoading() {
  return (
    <div className={CARDS} aria-label={t("Loading")}>
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-40 rounded-3xl" />
      ))}
    </div>
  );
}

/** Under a name. Nothing without enough music in common. */
export function Compatible({ score }: { score: number | null }) {
  if (score === null) return null;
  return t("<b>{share}</b> compatible", { share: percent(score), b: (words) => <span className="font-semibold text-primary-text tabular-nums">{words}</span> });
}
