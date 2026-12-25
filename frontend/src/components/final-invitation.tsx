import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { DuelIcon } from "@/components/brand";
import { Cover } from "@/components/cover";
import { buttonVariants } from "@/components/ui/button";
import type { Final } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@choosy/shared/cover-size";
import { challengersOf, FAVOURITES, invitationTo, isWaiting } from "@choosy/shared/final";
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
  if (!isWaiting(final)) return explain && final.rankings_needed > 0 ? <Locked needed={final.rankings_needed} className={className} /> : null;

  const newcomers = challengersOf(final);
  const shown = (newcomers.length > 0 ? newcomers : final.finalists).slice(0, FAVOURITES);
  return (
    <section aria-label="The final" className={cn("flex flex-wrap items-center gap-x-6 gap-y-5 rounded-3xl bg-card p-5 sm:p-6", className)}>
      <div className="flex -space-x-5" aria-hidden>
        {shown.map(({ track }, i) => (
          <div key={track.track_id} className="relative rounded-xl shadow-lg ring-3 ring-card" style={{ zIndex: shown.length - i }}>
            <Cover src={thumbnail(track.cover_url)} className="size-14 rounded-xl sm:size-18" />
          </div>
        ))}
      </div>
      <div className="min-w-48 flex-1">
        <h2 className="text-2xl">{newcomers.length > 0 ? "New challengers" : "The final"}</h2>
        <p className="mt-1 text-muted-foreground">{describe(final)}</p>
      </div>
      <Link to="/final" state={{ from }} className={cn(buttonVariants({ variant: "light", size: "lg" }), "max-sm:w-full")}>
        <DuelIcon className="size-6" /> {invitationTo(final)}
      </Link>
    </section>
  );
}

/** What is at stake, in one sentence. */
export function describe(final: Final): string {
  const newcomers = challengersOf(final).length;
  if (newcomers === 1) return "A song wants a place among your favourites.";
  if (newcomers > 1) return `${newcomers} songs want a place among your favourites.`;
  return `${final.finalists.length} songs stand out in your rankings. Which ones are your favourites?`;
}

function Locked({ needed, className }: { needed: number; className?: string }) {
  return (
    <p className={cn("text-muted-foreground", className)}>
      Rank {needed === 1 ? "one more album" : `${needed} more albums`} to play the final of your favourite songs.
    </p>
  );
}
