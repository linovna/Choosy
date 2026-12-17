import { useQuery } from "@tanstack/react-query";
import { MaximizeIcon, XIcon } from "lucide-react";
import { Link } from "react-router";
import { ErrorState, Skeleton } from "@/components/feedback";
import { HowWord, TASTES_PATH } from "@/components/how-link";
import { NoOne } from "@/components/people";
import { TasteMapView } from "@/components/taste-map";
import { Button, buttonVariants } from "@/components/ui/button";
import { FullScreen } from "@/components/ui/full-screen";
import type { TastePlace } from "@/lib/api";
import { exact, percent } from "@/lib/format";
import { tasteMapQuery } from "@/lib/queries";
import { rarityVerdict } from "@/lib/taste-map";
import { useFullScreen } from "@/lib/use-full-screen";

/** Everyone as a dot, the closer the more their tastes are alike: is mine in the crowd, or on its own? */
export function TasteMapPage() {
  const { data, error, refetch } = useQuery(tasteMapQuery);
  const full = useFullScreen();
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-[60dvh] rounded-3xl" />;
  if (data.crowd.length === 0)
    return (
      <NoOne title="The map needs a crowd">
        It opens once {exact(data.people_needed)} people have ranked something. There are {exact(data.nb_people)} so far.
      </NoOne>
    );
  return (
    <div className="flex flex-col gap-8">
      {data.me ? <Rarity me={data.me} nbPeople={data.nb_people} /> : <NotPlaced />}
      <figure className="-mx-4 sm:mx-0">
        <TasteMapView
          map={data}
          corner={
            <Button variant="light" onClick={full.open}>
              <MaximizeIcon aria-hidden /> Full screen
            </Button>
          }
        />
        <figcaption className="mt-4 px-4 text-center text-sm text-muted-foreground sm:px-0">
          Come closer: each dot is someone. The closer two dots, <HowWord to={`${TASTES_PATH}#map`}>the closer their tastes</HowWord>.
        </figcaption>
      </figure>
      <FullScreen open={full.isOpen} onClose={full.close} title="Taste map">
        <TasteMapView
          full
          map={data}
          corner={
            <Button variant="secondary" size="icon" className="bg-elevated hover:bg-muted" aria-label="Leave the full screen" onClick={full.close}>
              <XIcon />
            </Button>
          }
        />
        {data.me && (
          <div className="pointer-events-none absolute inset-x-0 top-0 bg-linear-to-b from-page via-page/70 to-transparent p-5 pr-20 pb-12">
            <p className="font-display text-2xl font-extrabold sm:text-3xl">{rarityVerdict(data.me.rarity)}</p>
            <p className="mt-1 text-sm text-muted-foreground">{comparedTo(data.me.rarity)} of {exact(data.nb_people)} people</p>
          </div>
        )}
      </FullScreen>
    </div>
  );
}

function Rarity({ me, nbPeople }: { me: TastePlace; nbPeople: number }) {
  return (
    <section aria-label="How rare my taste is" className="grid items-end gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
      <div>
        <h2 className="text-3xl sm:text-4xl">{rarityVerdict(me.rarity)}</h2>
        <p className="mt-3 text-muted-foreground">
          {!me.is_sure && "An early guess. "}
          <HowWord to={`${TASTES_PATH}#niche`}>{comparedTo(me.rarity)}</HowWord> of {exact(nbPeople)} people. {sharedBy(me.share)}
        </p>
      </div>
      <div>
        <div className="relative h-2 rounded-full bg-linear-to-r from-foreground/70 via-primary to-primary/15">
          <span
            className="absolute top-1/2 size-5 -translate-1/2 rounded-full border-4 border-page bg-foreground"
            style={{ left: `${100 * Math.min(0.98, Math.max(0.02, me.rarity))}%` }}
          />
        </div>
        <div className="mt-3 flex justify-between text-sm text-muted-foreground" aria-hidden>
          <span>Mainstream</span>
          <span>Niche</span>
        </div>
      </div>
    </section>
  );
}

/** Never "than 0%" nor "than 100%", at either end. */
function comparedTo(rarity: number): string {
  const others = rarity >= 0.5 ? rarity : 1 - rarity;
  return `${rarity >= 0.5 ? "Rarer" : "More common"} than ${percent(Math.min(0.99, others))}`;
}

function sharedBy(share: number): string {
  const people = Math.round(100 * share);
  if (people === 0) return "Fewer than 1 in 100 share it.";
  return `About ${people} in 100 share it.`;
}

function NotPlaced() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="text-muted-foreground">Rank an album or two to find your place among them.</p>
      <Link to="/music" className={buttonVariants({ variant: "secondary" })}>Your music</Link>
    </div>
  );
}
