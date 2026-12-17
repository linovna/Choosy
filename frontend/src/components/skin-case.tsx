import { RecordDisc } from "@/components/ranking-badge";
import type { Profile } from "@/lib/api";
import { cn } from "@/lib/cn";
import { RECORD_NAMES } from "@/lib/ranking";
import { isKnown, skinNamed, skinOf, type SkinName } from "@/lib/trophies";

/** The skins someone has found, each in the best metal they own. The one they wear is framed. */
export function SkinCase({ profile }: { profile: Profile }) {
  const metal = RECORD_NAMES.findLast((name) => profile.records[name] > 0) ?? "gold";
  const worn = skinOf(profile.user.record_skin);
  return (
    <ul className="flex flex-wrap gap-2 sm:gap-3">
      {["classic", ...profile.skins].filter(isKnown).map((name, i) => {
        const { title } = skinNamed(name);
        return (
          <li key={name} data-tip={title} className={cn("group rounded-2xl bg-card p-3 transition-colors hover:bg-elevated", name === worn && "ring-2 ring-primary")}>
            <span className="sr-only">{title}</span>
            <RecordDisc record={metal} skin={name} ranking={i + 1} className="size-12 sm:size-14" />
          </li>
        );
      })}
    </ul>
  );
}

export const SKIN_GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5";

/** Gold, platinum and diamond in one skin. */
export function Trio({ skin, className }: { skin: SkinName; className?: string }) {
  return (
    <span className={cn("flex gap-1.5", className)}>
      {RECORD_NAMES.map((record, i) => (
        <RecordDisc key={record} record={record} skin={skin} ranking={i + 2} delay={i * 80} className="size-10 sm:size-11" />
      ))}
    </span>
  );
}

/** A skin found, and what was done to deserve it, to look back on. */
export function SkinDetails({ name, how }: { name: SkinName; how: string | null | undefined }) {
  return (
    <>
      <Trio skin={name} />
      <span className="text-center">
        <span className="block text-sm font-semibold">{skinNamed(name).title}</span>
        <span className="mt-0.5 block text-xs text-balance text-muted-foreground">{how ?? (name === "classic" && "There from the start")}</span>
      </span>
    </>
  );
}
