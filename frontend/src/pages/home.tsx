import { useQuery } from "@tanstack/react-query";
import { ListMusicIcon, PlusIcon, SwordsIcon, UsersIcon } from "lucide-react";
import { Link } from "react-router";
import { useShell } from "@/components/app-shell";
import { EmptyState, ErrorState, RankingProgress, Skeleton } from "@/components/feedback";
import { Cover } from "@/components/media";
import { PlaylistMenu } from "@/components/playlist-menu";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Playlist } from "@/lib/api";
import { cn } from "@/lib/cn";
import { percent, plural } from "@/lib/format";
import { playlistsQuery } from "@/lib/queries";

const GRID = "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 xl:grid-cols-4";

export function HomePage() {
  const { openImport } = useShell();
  const { data: playlists, error, refetch } = useQuery(playlistsQuery);
  const groups = [
    { title: "Albums", items: playlists?.filter((p) => p.kind === "album") ?? [] },
    { title: "Playlists", items: playlists?.filter((p) => p.kind === "playlist") ?? [] },
  ].filter((group) => group.items.length > 0);

  return (
    <>
      <title>Your music · Music Rankings</title>
      <div className="flex items-center justify-between gap-4 py-6">
        <h1 className="text-3xl sm:text-4xl">Your music</h1>
        {playlists && playlists.length > 0 && (
          <Button onClick={openImport}>
            <PlusIcon /> Import
          </Button>
        )}
      </div>

      {error && !playlists ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !playlists ? (
        <div className={GRID} aria-label="Loading">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i}>
              <Skeleton className="aspect-square" />
              <Skeleton className="mt-3 h-4 w-2/3 rounded-full" />
            </div>
          ))}
        </div>
      ) : playlists.length === 0 ? (
        <EmptyState
          icon={<ListMusicIcon />}
          title="Bring your first album"
          action={
            <Button size="lg" onClick={openImport}>
              Import from Deezer
            </Button>
          }
        >
          Paste the Deezer link of an album or a public playlist, then pick your favourite, two songs at a time.
        </EmptyState>
      ) : (
        groups.map(({ title, items }) => (
          <section key={title} aria-label={title} className="mb-12">
            {groups.length > 1 && <h2 className="mb-5 text-2xl">{title}</h2>}
            <ul className={GRID}>
              {items.map((p) => (
                <PlaylistCard key={p.playlist_id} playlist={p} />
              ))}
            </ul>
          </section>
        ))
      )}
    </>
  );
}

function PlaylistCard({ playlist }: { playlist: Playlist }) {
  const { playlist_id: id, title, nb_tracks, nb_comparisons, placement_progress } = playlist;
  return (
    <li className="group relative">
      <div className="relative">
        <Cover
          src={playlist.picture_big ?? playlist.picture_med}
          className="w-full transition duration-300 ease-out-soft group-hover:brightness-75"
        />
        {nb_tracks >= 2 && (
          <Link
            to={`/playlists/${id}/duel`}
            state={{ from: "/" }}
            aria-label={`Rank ${title}`}
            className={cn(
              buttonVariants({ size: "icon" }),
              "absolute right-3 bottom-3 z-10 size-12 shadow-lg transition duration-200 ease-out-soft hover:scale-105 pointer-fine:translate-y-2 pointer-fine:opacity-0 pointer-fine:group-focus-within:translate-y-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:translate-y-0 pointer-fine:group-hover:opacity-100",
            )}
          >
            <SwordsIcon />
          </Link>
        )}
      </div>
      <div className="mt-3 flex items-start justify-between gap-1">
        <div className="min-w-0 flex-1">
          <Link to={`/playlists/${id}`} className="block truncate font-semibold after:absolute after:inset-0 after:rounded-cover">
            {title}
          </Link>
          <p className="truncate text-sm text-muted-foreground">
            {playlist.nb_members > 0 && <UsersIcon className="mr-1.5 inline size-3.5 align-[-0.125em]" aria-label="Shared" />}
            {playlist.artist && `${playlist.artist}, `}
            {nb_comparisons === 0 ? plural(nb_tracks, "track") : placement_progress >= 1 ? (playlist.artist ? "ranked" : "Ranked") : `${percent(placement_progress)} ranked`}
          </p>
        </div>
        <div className="relative z-10 -mt-1.5 -mr-2">
          <PlaylistMenu playlist={playlist} />
        </div>
      </div>
      {nb_comparisons > 0 && <RankingProgress value={placement_progress} className="mt-2" />}
    </li>
  );
}
