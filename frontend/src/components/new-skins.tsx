import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { MascotSymbol } from "@/components/mascot";
import { RecordDisc } from "@/components/ranking-badge";
import { cn } from "@/lib/cn";
import { areEyes, titleOfEyes } from "@choosy/shared/eyes/names";
import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { skinsQuery } from "@choosy/shared/queries";
import { isKnown, titleOfWorn } from "@choosy/shared/trophies/skins";

/** Tells that skins were earned, until the collection is opened. */
export function NewSkins({ className }: { className?: string }) {
  const { data: skins } = useQuery(skinsQuery);
  const names = (skins ?? []).filter((skin) => skin.is_new).map((skin) => skin.name).filter((name) => isKnown(name) || areEyes(name));
  // The rarest first.
  names.sort((a, b) => Number(areEyes(b)) - Number(areEyes(a)));
  const [first] = names;
  if (!first) return null;
  return (
    <Link
      to={areEyes(first) ? "/collection/eyes" : "/collection"}
      className={cn("inline-flex items-center gap-2.5 rounded-full bg-primary/20 py-1.5 pr-4 pl-2 text-sm font-semibold text-primary-text transition-colors hover:bg-primary/30", className)}
    >
      <span className="flex -space-x-2">
        {names.slice(0, 3).map((name) =>
          areEyes(name) ? <MascotSymbol key={name} skin={name} life="still" className="h-6" /> : <RecordDisc key={name} record="gold" skin={name} className="size-6" />,
        )}
      </span>
      {names.length === 1
        ? areEyes(first)
          ? t("New eyes: {name}", { name: titleOfEyes(first) })
          : t("New skin: {name}", { name: titleOfWorn(first) })
        : tn(names.length, "{n} new skin", "{n} new skins")}
    </Link>
  );
}
