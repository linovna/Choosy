import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { DuelIcon } from "@/components/brand";
import { Cover } from "@/components/cover";
import { buttonVariants } from "@/components/ui/button";
import type { Final } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@choosy/shared/cover-size";
import { describe, FAVOURITES, invitationTo, isWaiting, playersOf, titleOf, toOpen } from "@choosy/shared/final";
import { t } from "@choosy/shared/i18n";
import { finalQuery } from "@choosy/shared/queries";

interface FinalInvitationProps {
  /** The page it is on, where the final leads back. */
  from: string;
  /** Also says what opens it. */
  explain?: boolean;
  className?: string;
}

/** The best songs of all one's rankings wait for each other. Nothing while there is nothing to play for. */
export function FinalInvitation({ from, explain = false, className }: FinalInvitationProps) {
  const { data: final } = useQuery(finalQuery);
  if (!final) return null;
  if (!isWaiting(final)) return explain && final.rankings_needed > 0 ? <Locked final={final} className={className} /> : null;

  const shown = playersOf(final).slice(0, FAVOURITES);
  return (
    <section aria-label={t("The final")} className={cn("flex flex-wrap items-center gap-x-6 gap-y-5 rounded-3xl bg-card p-5 sm:p-6", className)}>
      <div className="flex -space-x-5" aria-hidden>
        {shown.map(({ track }, i) => (
          <div key={track.track_id} className="relative rounded-xl shadow-lg ring-3 ring-card" style={{ zIndex: shown.length - i }}>
            <Cover src={thumbnail(track.cover_url)} className="size-14 rounded-xl sm:size-18" />
          </div>
        ))}
      </div>
      <div className="min-w-48 flex-1">
        <h2 className="text-2xl">{titleOf(final)}</h2>
        <p className="mt-1 text-muted-foreground">{describe(final)}</p>
      </div>
      <Link to="/final" state={{ from }} className={cn(buttonVariants({ variant: "light", size: "lg" }), "max-sm:w-full")}>
        <DuelIcon className="size-6" /> {invitationTo(final)}
      </Link>
    </section>
  );
}

function Locked({ final, className }: { final: Final; className?: string }) {
  return (
    <p className={cn("text-muted-foreground", className)}>
      {t("Rank {albums} to play the final of your favourite songs.", { albums: toOpen(final) })}
    </p>
  );
}
