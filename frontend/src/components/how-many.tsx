import { UsersIcon } from "lucide-react";
import type { Playlist } from "@choosy/shared/api";
import { compact, exact } from "@choosy/shared/format";
import { peopleRank } from "@choosy/shared/versions";

/** How many people rank a music, from two on: the number, and the words on hover. */
export function HowMany({ people, kind }: { people: number; kind: Playlist["kind"] }) {
  if (people < 2) return null;
  const words = peopleRank(people, kind, exact);
  return (
    <span data-tip={words} className="inline-flex items-center gap-1.5 tabular-nums">
      <UsersIcon className="size-4" aria-hidden />
      <span aria-hidden>{compact(people)}</span>
      <span className="sr-only">{words}</span>
    </span>
  );
}
