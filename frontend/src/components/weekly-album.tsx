import { Link } from "react-router";
import { DuelIcon } from "@/components/brand";
import { Cover } from "@/components/cover";
import { Button, buttonVariants } from "@/components/ui/button";
import { coverUrl } from "@/lib/sample-duels";
import { useMyAlbum } from "@/lib/use-my-album";
import { albumOfTheWeek } from "@/lib/weekly-album";

/** A rendezvous: everyone ranks the same album, then looks at what the others think. */
export function WeeklyAlbum() {
  const album = albumOfTheWeek();
  const { mine, start, isStarting } = useMyAlbum(album.id);
  const isRanked = mine !== undefined && mine.placement_progress >= 0.5;
  return (
    <section aria-label="Album of the week" className="mb-9 flex flex-wrap items-center gap-x-6 gap-y-5 rounded-3xl bg-card p-5 sm:p-6">
      <Cover src={coverUrl(album, 250)} className="size-20 shrink-0 rounded-xl sm:size-24" />
      <div className="min-w-40 flex-1">
        <p className="text-sm font-semibold text-primary-text">Album of the week</p>
        <h2 className="mt-0.5 text-2xl">{album.title}</h2>
        <p className="mt-1 text-muted-foreground">{isRanked ? "Yours is ranked. A new one comes on Monday." : `${album.artist}. The same for everyone, until Sunday.`}</p>
      </div>
      {isRanked ? (
        <Link to={`/albums/${album.id}`} className={buttonVariants({ variant: "secondary", size: "lg", className: "max-sm:w-full" })}>
          What everyone thinks
        </Link>
      ) : (
        <Button variant="light" size="lg" className="max-sm:w-full" busy={isStarting} onClick={start}>
          {!isStarting && <DuelIcon className="size-6" />} {mine && mine.nb_comparisons > 0 ? "Keep ranking" : "Rank it"}
        </Button>
      )}
    </section>
  );
}
