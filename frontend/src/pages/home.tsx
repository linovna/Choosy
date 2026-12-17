import { useQuery } from "@tanstack/react-query";
import { PlusIcon } from "lucide-react";
import { lazy, Suspense } from "react";
import { Link } from "react-router";
import { useShell } from "@/components/app-shell";
import { DuelIcon } from "@/components/brand";
import { Count } from "@/components/count";
import { ErrorState, Skeleton } from "@/components/feedback";
import { FinalInvitation } from "@/components/final-invitation";
import { PlaylistCard } from "@/components/playlist-card";
import { PlaylistMenu } from "@/components/playlist-menu";
import { RecordShelf } from "@/components/ranking-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import type { Playlist } from "@/lib/api";
import { cn } from "@/lib/cn";
import { authorOf, byKind } from "@/lib/kinds";
import { orReload } from "@/lib/load-app";
import { playlistsQuery } from "@/lib/queries";
import { countRecords } from "@/lib/ranking";

// With its long list of albums, only for those who have none. Imported from here, it shares the code already loaded.
const FirstAlbums = lazy(async () => ({ default: (await orReload(import("@/components/first-albums"))).FirstAlbums }));

const GRID = "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 xl:grid-cols-4";

export function HomePage() {
  const { openImport } = useShell();
  const { data: playlists, error, refetch } = useQuery(playlistsQuery);
  const groups = byKind(playlists ?? []);

  return (
    <>
      <title>Your music · Choosy</title>
      {playlists?.length !== 0 && (
        <div className="flex items-center justify-between gap-4 py-6">
          <div>
            <h1 className="text-3xl sm:text-4xl">Your music</h1>
            {playlists && <RecordShelf records={countRecords(playlists)} className="mt-3" />}
          </div>
          {playlists && (
            <Button onClick={openImport}>
              <PlusIcon /> Import
            </Button>
          )}
        </div>
      )}

      {error && !playlists ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !playlists ? (
        <HomeSkeleton />
      ) : playlists.length === 0 ? (
        <Suspense fallback={<HomeSkeleton />}>
          <FirstAlbums onImport={openImport} />
        </Suspense>
      ) : (
        <>
          <FinalInvitation from="/" className="mb-10" />
          {groups.map(({ title, items }) => (
            <section key={title} aria-label={title} className="mb-12">
              {groups.length > 1 && <h2 className="mb-5 text-2xl">{title}</h2>}
              <ul className={GRID}>
                {items.map((p) => (
                  <HomeCard key={p.playlist_id} playlist={p} />
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </>
  );
}

function HomeSkeleton() {
  return (
    <div className={GRID} aria-label="Loading">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i}>
          <Skeleton className="aspect-square" />
          <Skeleton className="mt-3 h-4 w-2/3 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function HomeCard({ playlist }: { playlist: Playlist }) {
  return (
    <PlaylistCard
      playlist={playlist}
      detail={authorOf(playlist) ?? <Count n={playlist.nb_tracks} one="track" />}
      overlay={
        playlist.nb_tracks >= 2 && (
          <Tooltip content={`Rank this ${playlist.kind}`} side="top">
            <Link
              to={`/playlists/${playlist.playlist_id}/duel`}
              state={{ from: "/" }}
              aria-label={`Rank ${playlist.title}`}
              className={cn(
                buttonVariants({ variant: "light", size: "icon" }),
                "absolute right-3 bottom-3 z-10 size-12 shadow-lg transition duration-200 ease-out-soft hover:scale-105 pointer-fine:translate-y-2 pointer-fine:opacity-0 pointer-fine:group-focus-within:translate-y-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:translate-y-0 pointer-fine:group-hover:opacity-100",
              )}
            >
              <DuelIcon className="size-8" />
            </Link>
          </Tooltip>
        )
      }
      action={<PlaylistMenu playlist={playlist} />}
    />
  );
}
