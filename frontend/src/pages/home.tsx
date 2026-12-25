import { useQuery } from "@tanstack/react-query";
import { PlusIcon, ShuffleIcon } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { Link, useLocation } from "react-router";
import { useShell } from "@/components/app-shell";
import { Count } from "@/components/count";
import { ErrorState, Skeleton } from "@/components/feedback";
import { FinalInvitation } from "@/components/final-invitation";
import { NewAnswers } from "@/components/new-answers";
import { NewSkins } from "@/components/new-skins";
import { NextUp } from "@/components/next-up";
import { PlaylistCard } from "@/components/playlist-card";
import { PlaylistMenu } from "@/components/playlist-menu";
import { RecordShelf } from "@/components/ranking-badge";
import { Shelf, SHELF_ITEM } from "@/components/shelf";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Playlist, Suggestions } from "@choosy/shared/api";
import { doses } from "@choosy/shared/doses";
import { authorOf } from "@/lib/kinds";
import { orReload } from "@/lib/load-app";
import { nextUp } from "@/lib/next-up";
import { playlistsQuery, toRankQuery } from "@choosy/shared/queries";
import { countRecords } from "@choosy/shared/ranking";
import { useEyesWon } from "@/lib/eyes-won";

// With its long list of albums, only for those who have none. Imported from here, it shares the code already loaded.
const FirstAlbums = lazy(async () => ({ default: (await orReload(import("@/components/first-albums"))).FirstAlbums }));
// With the animation library, which only the duel loads otherwise: for the rare eyes just earned.
const EyesWon = lazy(async () => ({ default: (await orReload(import("@/components/eyes-won"))).EyesWon }));
// The same list, for another use: nothing above waits for it.
const ForYou = lazy(async () => ({ default: (await orReload(import("@/components/for-you"))).ForYou }));

const WeeklyAlbum = lazy(async () => ({ default: (await orReload(import("@/components/weekly-album"))).WeeklyAlbum }));

/** More are a click away, in "Your music". */
const MAX_UNTOUCHED = 12;

/** What to rank next. Everything one has is in `MusicPage`. */
export function HomePage() {
  const { openImport } = useShell();
  const { data: playlists, error, refetch } = useQuery(playlistsQuery);
  const { data: toRank, isPending } = useQuery(toRankQuery);
  // The first albums stay until the duel opens: the list, no longer empty, can come before it. Back here is another visit.
  const { key: visit } = useLocation();
  const [left, setLeft] = useState<string>();
  const picking = playlists?.length === 0 || left === visit;

  // Where the skins just earned are named.
  const eyesWon = useEyesWon(!picking && !!playlists);

  return (
    <>
      <title>Choosy</title>
      {eyesWon.eyes && (
        <Suspense>
          <EyesWon eyes={eyesWon.eyes} how={eyesWon.how} onClose={eyesWon.done} />
        </Suspense>
      )}
      {!picking && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pt-4 pb-5 lg:pt-0">
          <h1 className="text-3xl">Up next</h1>
          {playlists && (
            <>
              {/* On a phone, under the title and the button. */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3 empty:hidden max-sm:order-last max-sm:w-full sm:ml-auto">
                <NewAnswers />
                <NewSkins />
                <RecordShelf records={countRecords(playlists)} toCollection />
              </div>
              <div className="flex gap-2">
                {playlists.filter((p) => p.nb_tracks >= 2).length > 1 && (
                  <Link to="/mix" viewTransition state={{ from: "/" }} data-tip="Duels from all your music" className={buttonVariants()}>
                    <ShuffleIcon /> Mix
                  </Link>
                )}
                <Button variant="secondary" onClick={openImport}>
                  <PlusIcon /> Import
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {error && !playlists ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : picking ? (
        <Suspense fallback={<HomeSkeleton />}>
          <FirstAlbums onImport={openImport} onLeave={() => setLeft(visit)} />
        </Suspense>
      ) : !playlists || isPending ? (
        <HomeSkeleton />
      ) : (
        // Without the suggestions of the server, the page does with what it knows.
        <Shelves playlists={playlists} toRank={toRank ?? { to_start: [], albums: [] }} />
      )}
    </>
  );
}

function Shelves({ playlists, toRank }: { playlists: Playlist[]; toRank: Suggestions }) {
  const { started, untouched } = nextUp(playlists, toRank.to_start, doses.isResting);
  const [first, ...others] = started.length > 0 ? started : untouched.slice(0, 1);
  const waiting = untouched.filter((p) => p !== first);
  return (
    <>
      {first && <NextUp first={first} others={others} />}
      {waiting.length > 0 && (
        <Shelf
          title="Ready to rank"
          action={
            <Link to={`/music?${waiting.some((p) => p.kind === "album") ? "" : "kind=playlist&"}status=new`} className="px-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground">
              See all
            </Link>
          }
        >
          {waiting.slice(0, MAX_UNTOUCHED).map((p) => (
            <PlaylistCard
              key={p.playlist_id}
              playlist={p}
              detail={authorOf(p) ?? <Count n={p.nb_tracks} one="track" />}
              action={<PlaylistMenu playlist={p} />}
              className={SHELF_ITEM}
            />
          ))}
        </Shelf>
      )}
      <Suspense>
        <WeeklyAlbum />
      </Suspense>
      <FinalInvitation from="/" className="mb-9" />
      <Suspense>
        <ForYou playlists={playlists} found={toRank.albums} />
      </Suspense>
    </>
  );
}

function HomeSkeleton() {
  return (
    <div aria-label="Loading">
      <Skeleton className="mb-9 h-36 rounded-3xl sm:h-54" />
      <div className="flex gap-5 overflow-hidden">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={SHELF_ITEM}>
            <Skeleton className="aspect-square" />
            <Skeleton className="mt-3 h-4 w-2/3 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
