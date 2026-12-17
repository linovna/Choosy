import { RecordDisc } from "@/components/ranking-badge";
import type { Profile } from "@/lib/api";
import { cn } from "@/lib/cn";
import { RECORD_NAMES } from "@/lib/ranking";
import { isKnown, skinNamed, skinOf } from "@/lib/trophies";

/** The skins someone has found, each in the best metal they own. The one they wear is framed. */
export function SkinCase({ profile }: { profile: Profile }) {
  const metal = RECORD_NAMES.findLast((name) => profile.records[name] > 0) ?? "gold";
  const worn = skinOf(profile.user.record_skin);
  return (
    <ul className="flex flex-wrap gap-2 sm:gap-3">
      {["classic", ...profile.skins].filter(isKnown).map((name, i) => {
        const { title } = skinNamed(name);
        return (
          <li key={name} title={title} className={cn("group rounded-2xl bg-card p-3 transition-colors hover:bg-elevated", name === worn && "ring-2 ring-primary")}>
            <span className="sr-only">{title}</span>
            <RecordDisc record={metal} skin={name} ranking={i + 1} className="size-12 sm:size-14" />
          </li>
        );
      })}
    </ul>
  );
}
