import { useEffect, useRef } from "react";
import { MascotSymbol, type MascotHandle } from "@/components/mascot";
import { RecordDisc } from "@/components/ranking-badge";
import type { Profile } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { titleOfEyes, type EyesName } from "@choosy/shared/eyes/names";
import { t } from "@choosy/shared/i18n";
import { RECORD_NAMES } from "@choosy/shared/ranking";
import { EACH_ITS_OWN } from "@choosy/shared/wardrobe";
import { isKnown, ONE_OF_EACH, someOf, titleOfWorn, wornOf, type SkinName } from "@choosy/shared/trophies/skins";

/** The skins someone has found, each in the best metal they own. The one they wear is framed. */
export function SkinCase({ profile }: { profile: Profile }) {
  const metal = RECORD_NAMES.findLast((name) => profile.records[name] > 0) ?? "gold";
  const worn = wornOf(profile.user.record_skin);
  return (
    <ul className="flex flex-wrap gap-2 sm:gap-3">
      {["classic", ...profile.skins].filter(isKnown).map((name) => {
        const title = titleOfWorn(name);
        return (
          <li key={name} data-tip={title} className={cn("group rounded-2xl bg-card p-3 transition-colors hover:bg-elevated", name === worn && "ring-2 ring-primary")}>
            <span className="sr-only">{title}</span>
            <RecordDisc record={metal} skin={name} className="size-12 sm:size-14" />
          </li>
        );
      })}
    </ul>
  );
}

export const SKIN_GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5";

/** For the eyes, fewer and larger. */
export const EYES_GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3";

/** Gold, platinum and diamond in one skin. */
export function Trio({ skin, className }: { skin: SkinName; className?: string }) {
  return (
    <span className={cn("flex gap-1.5", className)}>
      {RECORD_NAMES.map((record, i) => (
        <RecordDisc key={record} record={record} skin={skin} delay={i * 80} className="size-10 sm:size-11" />
      ))}
    </span>
  );
}

/** The same in three of the skins found, as what "One of each" looks like. */
export function MixedDetails({ found }: { found: readonly string[] }) {
  const some = someOf(found, RECORD_NAMES.length);
  return (
    <>
      <span className="flex gap-1.5">
        {RECORD_NAMES.map((record, i) => (
          <RecordDisc key={record} record={record} skin={some[i]} delay={i * 80} className="size-10 sm:size-11" />
        ))}
      </span>
      <Feat title={titleOfWorn(ONE_OF_EACH)} how={t(EACH_ITS_OWN)} isFirst={false} />
    </>
  );
}

/** A skin found, and what was done to deserve it, to look back on. */
export function SkinDetails({ name, how, isMissing }: { name: SkinName; how: string | null | undefined; isMissing?: boolean }) {
  return (
    <>
      <Trio skin={name} />
      <Feat title={titleOfWorn(name)} how={how} isFirst={name === "classic"} isMissing={isMissing} />
    </>
  );
}

/** `isMissing`: on the page of someone else, one that I have not found yet. */
function Feat({ title, how, isFirst, isMissing }: { title: string; how: string | null | undefined; isFirst: boolean; isMissing?: boolean }) {
  return (
    <span className="text-center">
      <span className="block text-sm font-semibold">{title}</span>
      <span className="mt-0.5 block text-xs text-balance text-muted-foreground">{how ?? (isFirst && t("There from the start"))}</span>
      {isMissing && <span className="mt-1.5 inline-block rounded-full bg-primary/20 px-2 py-0.5 text-xs font-semibold text-primary-text">{t("You don’t have it yet")}</span>}
    </span>
  );
}

/** The same for the eyes: they do nothing, so that a page may show them all, until the pointer enters the `group` around them. */
export function EyesDetails({ name, how, isMissing }: { name: EyesName; how: string | null | undefined; isMissing?: boolean }) {
  const place = useRef<HTMLSpanElement>(null);
  const eyes = useRef<MascotHandle>(null);
  useEffect(() => {
    const group = place.current?.closest(".group");
    // Half the time what shakes them, half the time what pleases them: each skin has something for both.
    const play = () => eyes.current?.play(Math.random() < 0.5 ? "startle" : "delight");
    group?.addEventListener("pointerenter", play);
    return () => group?.removeEventListener("pointerenter", play);
  }, []);
  return (
    <>
      <span ref={place} aria-hidden className="pointer-events-none">
        <MascotSymbol ref={eyes} skin={name} life="asked" className="h-16 sm:h-24" />
      </span>
      <Feat title={titleOfEyes(name)} how={how} isFirst={name === "eyes"} isMissing={isMissing} />
    </>
  );
}

/** Eyes still to find: they sleep. */
export function ShutEyes() {
  return (
    <svg viewBox="-90 -48 180 96" aria-hidden className="h-16 w-auto sm:h-24">
      {[-42.2, 42.2].map((x) => (
        <path key={x} d={`M${x - 36} 4Q${x} 22 ${x + 36} 4`} fill="none" strokeWidth={5} strokeLinecap="round" className="stroke-foreground/20" />
      ))}
    </svg>
  );
}
