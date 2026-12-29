import { Link } from "react-router";
import { MascotSymbol } from "@/components/mascot";
import { RecordDisc } from "@/components/ranking-badge";
import { cn } from "@/lib/cn";
import { areEyes } from "@choosy/shared/eyes/names";
import { skinOf } from "@choosy/shared/trophies/skins";
import { kindOfNew, sayNewSkins, useNewSkins } from "@choosy/shared/wardrobe";

export const pathToNew = (names: string[]) => (kindOfNew(names) === "eyes" ? "/collection/eyes" : "/collection");

/** What was won, three at most, beside its name. `large`: as high as the faces of a piece of news. */
export function SkinPictures({ names, large }: { names: string[]; large?: boolean }) {
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center", large ? "-space-x-3" : "-space-x-2")}>
      {names.slice(0, 3).map((name) =>
        areEyes(name) ? (
          <MascotSymbol key={name} skin={name} life="still" className={large ? "h-8" : "h-6"} />
        ) : (
          <RecordDisc key={name} record="gold" skin={skinOf(name)} className={large ? "size-10" : "size-6"} />
        ),
      )}
    </span>
  );
}

/** Tells that skins were earned, where one stops playing. `beforeEyes`: the eyes have their own moment just after. */
export function NewSkins({ beforeEyes, className }: { beforeEyes?: boolean; className?: string }) {
  const { names: all } = useNewSkins();
  const names = beforeEyes ? all.filter((name) => !areEyes(name)) : all;
  if (names.length === 0) return null;
  return (
    <Link
      to={pathToNew(names)}
      className={cn("inline-flex items-center gap-2.5 rounded-full bg-primary/20 py-1.5 pr-4 pl-2 text-sm font-semibold text-primary-text transition-colors hover:bg-primary/30", className)}
    >
      <SkinPictures names={names} />
      {sayNewSkins(names)}
    </Link>
  );
}
