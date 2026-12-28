import { useQuery } from "@tanstack/react-query";
import { DiscIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { DuelIcon } from "@/components/brand";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback";
import { FriendFaces } from "@/components/friend-faces";
import { Halo } from "@/components/halo";
import { Cover } from "@/components/cover";
import { DeezerButton } from "@/components/deezer-button";
import { CommonRanking } from "@/components/common-ranking";
import { HowMany } from "@/components/how-many";
import { useRival } from "@/components/compare";
import { GroupTogether, Together, useTogether } from "@/components/friends-together";
import { AskedHere } from "@/components/new-answers";
import { TrackList } from "@/components/track-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tab, Tabs } from "@/components/ui/tabs";
import { ApiError, type AlbumRanking } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { albumQuery, groupsAboutQuery } from "@choosy/shared/queries";
import { useMyAlbum } from "@/lib/use-my-album";

/** How everyone ranks the tracks of an album. */
export function AlbumPage() {
  const id = Number(useParams().albumId);
  const { data: album, error, refetch } = useQuery(albumQuery(id));
  const { mine, start, isStarting } = useMyAlbum(id);
  const music = useMemo(() => ({ kind: "album" as const, deezer_id: id }), [id]);
  const subject = { music, mine };
  const together = useTogether(subject);
  const { data: groups } = useQuery(groupsAboutQuery("album", id));
  const [, , , view, code] = useLocation().pathname.split("/");
  const isFriends = view === "friends" && together !== undefined;
  const group = view === "groups" ? groups?.find((g) => g.code === code) : undefined;
  const rival = useRival(subject, "us");
  const [corner, setCorner] = useState<HTMLElement | null>(null);

  if (error instanceof ApiError && error.status === 404) {
    return (
      <EmptyState
        icon={<DiscIcon />}
        title={t("No ranking to show")}
        action={
          <Button onClick={start} busy={isStarting}>
            {t("Rank this album")}
          </Button>
        }
      >
        {t("Nobody shows a ranking of this album yet.")}
      </EmptyState>
    );
  }
  if (error && !album) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!album) return <AlbumSkeleton />;

  return (
    <>
      <title>{t("{title}, by everyone · Choosy", { title: album.title })}</title>
      <Header album={album} />
      {(together || (groups?.length ?? 0) > 0) && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <Tabs label={t("Views")} className="mb-0">
            <Tab to={`/albums/${id}`} active={!isFriends && !group}>{t("Everyone")}</Tab>
            {together && <Tab to={`/albums/${id}/friends`} active={isFriends}>{t("Friends")}</Tab>}
            {groups?.map((g) => (
              <Tab key={g.code} to={`/albums/${id}/groups/${g.code}`} active={g === group}>
                <span className="block max-w-40 truncate">{g.name}</span>
              </Tab>
            ))}
          </Tabs>
          <div ref={setCorner} className="empty:hidden max-sm:w-full" />
        </div>
      )}
      {isFriends ? (
        <Together subject={subject} title={album.title} path={`/albums/${id}/friends`} together={together} corner={corner}>
          <TrackList subject={subject} tracks={together.tracks} search="" hasPodium rival={rival} />
        </Together>
      ) : group ? (
        <GroupTogether key={group.code} code={group.code} name={group.name} subject={subject} title={album.title} path={`/albums/${id}/groups/${group.code}`} corner={corner} />
      ) : (
        <CommonRanking album={album} subject={subject} base={`/albums/${id}`} />
      )}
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
      <AskedHere music={{ kind: "album", deezer_id: album.album_id }} />
      <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-end sm:gap-8 sm:text-left">
        <Cover src={album.picture_big ?? album.picture_med} className="w-48 shadow-2xl sm:w-56" />
        <div className="min-w-0 flex-1">
          <h1 className="text-4xl leading-[1.05] wrap-break-word sm:text-5xl xl:text-6xl">{album.title}</h1>
          <p className="mt-2 text-xl font-semibold wrap-break-word text-muted-foreground">
            {[album.artist, album.release_date?.slice(0, 4)].filter(Boolean).join(", ")}
          </p>
          <p className="mt-3 text-muted-foreground">{album.nb_people > 0 ? <HowMany people={album.nb_people} kind="album" /> : t("No public ranking yet")}</p>
          <FriendFaces kind="album" deezerId={album.album_id} className="mt-4 justify-center sm:justify-start" />
          <div className="mt-6 flex items-center justify-center gap-2 sm:justify-start">
            {mine ? (
              <Link to={`/playlists/${mine.playlist_id}`} className={buttonVariants({ size: "lg" })}>
                {t("Your ranking")}
              </Link>
            ) : (
              <Button size="lg" onClick={start} busy={isStarting}>
                <DuelIcon className="size-7" /> {t("Rank this album")}
              </Button>
            )}
            <DeezerButton kind="album" deezer_id={album.album_id} />
          </div>
        </div>
      </div>
    </header>
  );
}

function AlbumSkeleton() {
  return (
    <div aria-label={t("Loading")}>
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
