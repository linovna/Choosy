import { useQuery } from "@tanstack/react-query";
import { PlusIcon } from "lucide-react";
import { lazy, Suspense } from "react";
import { useShell } from "@/components/app-shell";
import { Count } from "@/components/count";
import { ErrorState, Skeleton } from "@/components/feedback";
import { FinalInvitation } from "@/components/final-invitation";
import { NewSkins } from "@/components/new-skins";
import { PlaylistCard } from "@/components/playlist-card";
import { PlaylistMenu } from "@/components/playlist-menu";
import { RecordShelf } from "@/components/ranking-badge";
import { Button } from "@/components/ui/button";
import type { Playlist } from "@/lib/api";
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
            {playlists && (
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3 empty:hidden">
                <RecordShelf records={countRecords(playlists)} toCollection />
                <NewSkins />
              </div>
            )}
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
      rank="large"
      action={<PlaylistMenu playlist={playlist} />}
    />
  );
}
