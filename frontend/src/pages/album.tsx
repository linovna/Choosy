import { useQuery } from "@tanstack/react-query";
import { DiscIcon } from "lucide-react";
import { Link, useParams } from "react-router";
import { DuelIcon } from "@/components/brand";
import { Count } from "@/components/count";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback";
import { FriendFaces } from "@/components/friend-faces";
import { Halo } from "@/components/halo";
import { Cover } from "@/components/cover";
import { CommonRanking } from "@/components/common-ranking";
import { ListenMenu } from "@/components/playlist-menu";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError, type AlbumRanking } from "@choosy/shared/api";
import { albumQuery } from "@choosy/shared/queries";
import { useMyAlbum } from "@/lib/use-my-album";

/** How everyone ranks the tracks of an album. */
export function AlbumPage() {
  const id = Number(useParams().albumId);
  const { data: album, error, refetch } = useQuery(albumQuery(id));

  if (error instanceof ApiError && error.status === 404) {
    return (
      <EmptyState
        icon={<DiscIcon />}
        title="No ranking to show"
        action={
          <Link to="/albums" className={buttonVariants()}>
            Search an album
          </Link>
        }
      >
        Nobody shows a ranking of this album yet.
      </EmptyState>
    );
  }
  if (error && !album) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!album) return <AlbumSkeleton />;

  return (
    <>
      <title>{`${album.title}, by everyone · Choosy`}</title>
      <Header album={album} />
      <CommonRanking album={album} />
    </>
  );
}

function Header({ album }: { album: AlbumRanking }) {
  const { mine, start, isStarting } = useMyAlbum(album.album_id);
  return (
    <header className="relative isolate pt-6 pb-8">
      <div className="pointer-events-none absolute inset-x-[-50vw] -top-8 -bottom-10 -z-10 overflow-hidden mask-b-from-20%" aria-hidden>
        <Halo src={album.picture_med} opacity={0.25} className="scale-150 saturate-150" />
      </div>
      <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-end sm:gap-8 sm:text-left">
        <Cover src={album.picture_big ?? album.picture_med} className="w-48 shadow-2xl sm:w-56" />
        <div className="min-w-0 flex-1">
          <h1 className="text-4xl leading-[1.05] wrap-break-word sm:text-5xl xl:text-6xl">{album.title}</h1>
          <p className="mt-2 text-xl font-semibold wrap-break-word text-muted-foreground">
            {[album.artist, album.release_date?.slice(0, 4)].filter(Boolean).join(", ")}
          </p>
          <p className="mt-3 text-muted-foreground">
            {album.nb_people > 0 ? (
              <>
                Ranked by <Count n={album.nb_people} one="person" many="people" />
              </>
            ) : (
              "No public ranking yet"
            )}
          </p>
          <FriendFaces kind="album" deezerId={album.album_id} className="mt-4 justify-center sm:justify-start" />
          <div className="mt-6 flex items-center justify-center gap-2 sm:justify-start">
            {mine ? (
              <Link to={`/playlists/${mine.playlist_id}`} className={buttonVariants({ size: "lg" })}>
                Your ranking
              </Link>
            ) : (
              <Button size="lg" onClick={start} busy={isStarting}>
                <DuelIcon className="size-7" /> Rank this album
              </Button>
            )}
            <ListenMenu title={album.title} kind="album" deezer_id={album.album_id} />
          </div>
        </div>
      </div>
    </header>
  );
}

function AlbumSkeleton() {
  return (
    <div aria-label="Loading">
      <div className="flex flex-col items-center gap-8 pt-6 pb-8 sm:flex-row sm:items-end">
        <Skeleton className="size-48 sm:size-56" />
        <div className="w-full flex-1 space-y-4">
          <Skeleton className="h-12 w-2/3 rounded-2xl" />
          <Skeleton className="h-4 w-1/3 rounded-full" />
        </div>
      </div>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="mb-2 h-12" />
      ))}
    </div>
  );
}
