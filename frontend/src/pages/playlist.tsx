import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { AlbumChart } from "@/components/album-chart";
import { useShell } from "@/components/app-shell";
import { CommonRanking } from "@/components/common-ranking";
import { ComparedWith, type Subject, useHasOthers, useMine, useRival } from "@/components/compare";
import { Count } from "@/components/count";
import { DeezerButton } from "@/components/deezer-button";
import { ErrorState, Skeleton } from "@/components/feedback";
import { FriendFaces } from "@/components/friend-faces";
import { GroupTogether, Together, useTogether } from "@/components/friends-together";
import { HowMany } from "@/components/how-many";
import { HowWord, MATHS_PATH } from "@/components/how-link";
import { Halo } from "@/components/halo";
import { Cover } from "@/components/cover";
import { PlaylistMenu } from "@/components/playlist-menu";
import { RatingHistoryChart } from "@/components/rating-history";
import { ShareButton } from "@/components/share-button";
import { RecordSkinDialog } from "@/components/record-skin-dialog";
import { RankCover } from "@/components/rank-cover";
import { RANK_BUTTON, RankEyes } from "@/components/rank-button";
import { COVER_NOTCH, NOTCH_BADGE, RankingBadge } from "@/components/ranking-badge";
import { AskedHere } from "@/components/new-answers";
import { TrackList } from "@/components/track-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { Tab, Tabs } from "@/components/ui/tabs";
import { Tooltip, TooltipLines } from "@/components/ui/tooltip";
import { HiddenSign } from "@/components/visibility";
import { Perch } from "@/components/visits";
import { ComesIn, WhoseRanking } from "@/components/whose-ranking";
import type { Playlist, RankedTrack } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@choosy/shared/cover-size";
import { formatPlaylistDuration, percent } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { authorOf } from "@choosy/shared/kinds";
import { usePlayingTrackId } from "@/lib/player";
import { albumQuery, groupsAboutQuery, historyQuery, tracksQuery, usePlaylist } from "@choosy/shared/queries";
import { wayToNext } from "@choosy/shared/next-up";
import { PODIUM_FROM, rarityOf, recordOf } from "@choosy/shared/ranking";
import { metalOf } from "@choosy/shared/record-names";
import { keyOf, useSongs } from "@choosy/shared/versions";
import { useStartRanking } from "@/lib/use-my-album";
import { useTyped } from "@/lib/use-typed";

export function PlaylistPage() {
  const id = Number(useParams().playlistId);
  const playlist = usePlaylist(id);
  const tracks = useQuery(tracksQuery(id));
  const error = playlist.error ?? tracks.error;

  if (error && !(playlist.data && tracks.data)) {
    return <ErrorState error={error} onRetry={() => void Promise.all([playlist.refetch(), tracks.refetch()])} />;
  }
  if (!playlist.data) return <PlaylistSkeleton />;

  return (
    <>
      <title>{t("{page} · Choosy", { page: playlist.data.title })}</title>
      <Header playlist={playlist.data} tracks={tracks.data ?? []} />
      <ComesIn key={id} playlist={playlist.data}>
        <Views playlist={playlist.data} tracks={tracks.data} />
      </ComesIn>
    </>
  );
}

/** Up to so many songs, one finds a title faster by looking. */
const SEARCHED_FROM = 25;

/** The ranking, and the other ways to look at it. */
function Views({ playlist, tracks }: { playlist: Playlist; tracks: RankedTrack[] | undefined }) {
  const { playlist_id: id, deezer_id: deezerId, kind, role, nb_comparisons } = playlist;
  const isMine = role !== "viewer";
  const own = useMine(playlist);
  const subject: Subject = isMine ? { music: playlist, mine: playlist } : { music: playlist, mine: own, theirs: playlist };
  const together = useTogether(subject);
  const client = useQueryClient();
  const [search, setSearch] = useTyped();
  const [corner, setCorner] = useState<HTMLElement | null>(null);
  const [, , , view, way] = useLocation().pathname.split("/");
  const hasPodium = playlist.placement_progress >= PODIUM_FROM && tracks !== undefined && tracks.length >= 3;
  const hasChart = hasPodium && kind === "album";
  const { data: groups } = useQuery(groupsAboutQuery(kind, deezerId));
  const group = view === "groups" ? groups?.find((g) => g.code === way) : undefined;
  const hasHistory = nb_comparisons > 0;
  const hasEveryone = kind === "album";
  const views = { chart: hasChart, history: hasHistory, friends: together !== undefined, groups: group !== undefined, everyone: hasEveryone };
  const shown = view !== undefined && view in views && views[view as keyof typeof views] ? (view as keyof typeof views) : "ranking";
  const whose = shown === "friends" ? "us" : isMine ? "me" : keyOf(playlist.owner.user_id);
  const rival = useRival(subject, whose);
  const hasOthers = useHasOthers(playlist);
  const searchIn = t(kind === "album" ? "Search in this album" : "Search in this playlist");
  const { data: mySongs } = useSongs(!isMine && shown === "chart" && own && own.nb_comparisons > 0 ? { source: { from: "playlist", id: own.playlist_id } } : undefined);
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        {Object.values(views).some(Boolean) && (
          <Tabs label={t("Views")} className="mb-0">
            <Tab to={`/playlists/${id}`} active={shown === "ranking"}>{t("Ranking")}</Tab>
            {hasChart && <Tab to={`/playlists/${id}/chart`} active={shown === "chart"}>{t("Track by track")}</Tab>}
            {hasHistory && (
              <Tab to={`/playlists/${id}/history`} active={shown === "history"} load={() => void client.prefetchQuery(historyQuery(id))}>
                {t("History")}
              </Tab>
            )}
            {together && <Tab to={`/playlists/${id}/friends`} active={shown === "friends"}>{t("Friends")}</Tab>}
            {groups?.map(({ code, name }) => (
              <Tab key={code} to={`/playlists/${id}/groups/${code}`} active={group?.code === code}>
                <span className="block max-w-40 truncate">{name}</span>
              </Tab>
            ))}
            {hasEveryone && (
              <Tab to={`/playlists/${id}/everyone`} active={shown === "everyone"} load={() => void client.prefetchQuery(albumQuery(deezerId))}>
                {t("Everyone")}
              </Tab>
            )}
          </Tabs>
        )}
        {(playlist.nb_tracks > SEARCHED_FROM || search !== "") && (shown === "ranking" || (shown === "friends" && !way)) && (
          <SearchField
            label={searchIn}
            placeholder={searchIn}
            value={search}
            onChange={setSearch}
            className="w-full sm:w-60"
          />
        )}
        <div ref={setCorner} className="empty:hidden max-sm:w-full" />
      </div>
      {!tracks ? (
        <TracksSkeleton />
      ) : shown === "chart" ? (
        <AlbumChart tracks={tracks} mine={mySongs} />
      ) : shown === "history" ? (
        <HistoryView playlist={playlist} tracks={tracks} corner={corner} />
      ) : shown === "everyone" ? (
        <EveryoneView subject={subject} base={`/playlists/${id}/everyone`} />
      ) : shown === "friends" && together ? (
        <Together subject={subject} title={playlist.title} path={`/playlists/${id}/friends`} together={together} corner={corner}>
          <TrackList subject={subject} tracks={together.tracks} search={search} hasPodium rival={rival} />
        </Together>
      ) : group ? (
        <GroupTogether key={group.code} code={group.code} name={group.name} subject={subject} title={playlist.title} path={`/playlists/${id}/groups/${group.code}`} corner={corner} />
      ) : (
        <>
          <Standout kind={kind} tracks={tracks} />
          {isMine && nb_comparisons > 0 && hasOthers && (
            <div className="mb-3 flex text-sm text-muted-foreground">
              <ComparedWith subject={subject} shown="me" />
            </div>
          )}
          <TrackList subject={subject} tracks={tracks} search={search} hasPodium={hasPodium} isMine={isMine} rival={rival} />
        </>
      )}
    </>
  );
}

/** The same album as everyone ranks it, next to one's own ranking. */
function EveryoneView({ subject, base }: { subject: Subject; base: string }) {
  const { data, error, refetch } = useQuery(albumQuery(subject.music.deezer_id));
  if (data) return <CommonRanking album={data} subject={subject} base={base} />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  return <TracksSkeleton />;
}

function HistoryView({ playlist: { playlist_id: playlistId, title }, tracks, corner }: { playlist: Playlist; tracks: RankedTrack[]; corner: HTMLElement | null }) {
  const { data, error, refetch } = useQuery(historyQuery(playlistId));
  // Every track that played may have been removed since.
  if (data && Object.keys(data.ratings).length === 0) return <p className="py-12 text-center text-muted-foreground">{t("None of these tracks has played yet.")}</p>;
  if (data) return <RatingHistoryChart title={title} history={data} tracks={tracks} corner={corner} />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  return (
    <div aria-label={t("Loading")}>
      <Skeleton className="mt-7 mb-24 h-72 sm:h-96" />
    </div>
  );
}

function Header({ playlist, tracks }: { playlist: Playlist; tracks: RankedTrack[] }) {
  const { openSignUp } = useShell();
  const navigate = useNavigate();
  // The halo takes the colours of the track being heard, then those of the playlist again.
  const playingId = usePlayingTrackId();
  const playing = playingId === null ? undefined : tracks.find(({ track }) => track.track_id === playingId);
  const { nb_tracks, role } = playlist;
  const mine = useMine(playlist);
  const badge = useRef<HTMLDivElement>(null);
  const [dressing, setDressing] = useState(false);
  const [isTold, tell] = useState(false);
  const { record, next, progress } = recordOf(playlist);
  // Its owner changes the look of its record by touching it.
  const canDress = role === "owner" && record !== undefined;
  const reached = record ? t("{record} record", { record: metalOf(record) }) : t("{share} ranked", { share: percent(progress) });
  return (
    <header className="relative isolate pt-5 pb-6 lg:pt-0">
      {/* It goes under the header, over the tabs: it must let the clicks through. */}
      <div className="pointer-events-none absolute inset-x-[-50vw] -top-8 -bottom-10 -z-10 overflow-hidden mask-b-from-20%" aria-hidden>
        <Halo src={thumbnail(playing?.track.cover_url ?? playlist.picture_med)} opacity={0.25} className="scale-150 saturate-150" />
      </div>
      {role === "viewer" && !mine && <AskedHere music={playlist} />}
      {role === "viewer" && <WhoseRanking key={playlist.playlist_id} playlist={playlist} mine={mine} />}
      {/* The title is level with the top of the cover, what is under it with the bottom. */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-5 sm:grid-rows-[1fr_auto] sm:gap-x-7 sm:gap-y-3 xl:grid-cols-[auto_minmax(0,1fr)_auto]">
        <Tooltip
          anchor={badge}
          open={isTold}
          onOpenChange={tell}
          content={
            <TooltipLines
              title={<span className="inline-block first-letter:uppercase">{reached}</span>}
              detail={
                next && (
                  <>
                    <span className="block">{wayToNext(playlist)}</span>
                    <span className="inline-block first-letter:uppercase">{t("{record} at {n} duels per track", { record: metalOf(next.name), n: next.rounds })}</span>
                  </>
                )
              }
            />
          }
        >
          <div className="group relative self-start sm:row-span-2">
            <Perch />
            {role === "viewer" ? (
              <Cover src={playlist.picture_big ?? playlist.picture_med} className={cn("w-28 sm:w-36", COVER_NOTCH)} />
            ) : (
              <RankCover playlist={playlist} isRepeated coverClassName={cn("w-28 sm:w-36", COVER_NOTCH)} />
            )}
            <RankingBadge ref={badge} isMain playlist={playlist} skin={role === "viewer" ? playlist.owner.record_skin : undefined} className={NOTCH_BADGE} />
            {/* A pointer already saw how far it is: a finger has only the touch for it, and the skin is in the menu too. */}
            <button
              type="button"
              onClick={({ nativeEvent }) => (canDress && (nativeEvent as PointerEvent).pointerType !== "touch" ? setDressing(true) : tell(true))}
              aria-label={canDress ? t("Skin of the record") : wayToNext(playlist)}
              className={cn(NOTCH_BADGE, "cursor-pointer rounded-full")}
            />
          </div>
        </Tooltip>
        <div className="min-w-0 xl:row-span-2">
          <h1 className="-mt-1 xl:-mt-1.5 line-clamp-3 text-2xl leading-[1.1] wrap-break-word sm:line-clamp-2 sm:text-4xl xl:text-[2.75rem]" data-tip={playlist.title}>
            {playlist.title}
          </h1>
          {authorOf(playlist) && (
            <p className="mt-2 font-semibold wrap-break-word">{[authorOf(playlist), playlist.release_date?.slice(0, 4)].filter(Boolean).join(", ")}</p>
          )}
          <p className="mt-0.5 text-sm text-muted-foreground">
            <Count n={nb_tracks} one="track" />, {formatPlaylistDuration(playlist.duration_sec)}
            {role === "owner" && playlist.is_hidden && <HiddenSign className="ml-2" />}
          </p>
          {playlist.nb_people > 1 && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              <HowMany people={playlist.nb_people} kind={playlist.kind} />
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 max-sm:col-span-2 xl:row-span-2 xl:flex-col xl:flex-nowrap xl:items-end">
          <div className="flex items-center gap-1 max-sm:w-full xl:flex-row-reverse">
            {role === "viewer" && !mine && <RankItToo playlist={playlist} />}
            {role !== "viewer" && nb_tracks >= 2 && (
              <div className="mr-2 max-sm:flex-1 xl:mr-0 xl:ml-2">
                <Link to={`/playlists/${playlist.playlist_id}/duel`} viewTransition className={cn(buttonVariants(), RANK_BUTTON)}>
                  <RankEyes /> {t("Rank")}
                </Link>
              </div>
            )}
            <DeezerButton kind={playlist.kind} deezer_id={playlist.deezer_id} />
            {/* The ranking of someone else is not mine to send: there, the button sends mine, once there is one. */}
            {role !== "viewer" ? (
              <ShareButton key={`share-${playlist.playlist_id}`} playlist={playlist} onSignUp={openSignUp} />
            ) : (
              mine && <ShareButton key={`share-${mine.playlist_id}`} playlist={mine} title={t("Share your ranking")} onSignUp={openSignUp} />
            )}
            <PlaylistMenu key={`menu-${playlist.playlist_id}`} playlist={playlist} onGone={() => void navigate("/")} isOnPage />
          </div>
          <FriendFaces key={playlist.playlist_id} kind={playlist.kind} deezerId={playlist.deezer_id} except={playlist.playlist_id} />
        </div>
      </div>
      {canDress && <RecordSkinDialog playlist={playlist} open={dressing} onOpenChange={setDressing} />}
    </header>
  );
}

/** A favourite so far ahead that few rankings have one. */
function Standout({ kind, tracks: [first, ...others] }: { kind: Playlist["kind"]; tracks: RankedTrack[] }) {
  if (!first?.one_in) return null;
  const lead = first.elo_rating - others.reduce((sum, row) => sum + row.elo_rating, 0) / others.length;
  return (
    <p className="mb-5 max-w-2xl text-sm text-balance">
      {t("<b>{title}</b> stands out, {points} points above the average.", { title: first.track.title, points: Math.round(lead), b: (words) => <strong className="font-semibold">{words}</strong> })}{" "}
      <span className="text-muted-foreground">
        <HowWord to={`${MATHS_PATH}#standout`}>{rarityOf(first.one_in, kind)}</HowWord>
      </span>
    </p>
  );
}

/** Someone else's playlist or album: the same one from Deezer, to rank on one's own side. */
function RankItToo({ playlist }: { playlist: Playlist }) {
  const navigate = useNavigate();
  const { start, isStarting } = useStartRanking(playlist, ({ playlist_id }) => void navigate(`/playlists/${playlist_id}`));
  return (
    <Button busy={isStarting} onClick={start} className={RANK_BUTTON}>
      <RankEyes /> {t("Rank it too")}
    </Button>
  );
}

function PlaylistSkeleton() {
  return (
    <div aria-label={t("Loading")}>
      <div className="flex gap-5 pt-5 pb-6 sm:gap-7 lg:pt-0">
        <Skeleton className="size-28 shrink-0 sm:size-36" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-9 w-2/3 rounded-2xl" />
          <Skeleton className="h-4 w-1/3 rounded-full" />
        </div>
      </div>
      <TracksSkeleton />
    </div>
  );
}

function TracksSkeleton() {
  return (
    <div aria-label={t("Loading")}>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="mb-2 h-14" />
      ))}
    </div>
  );
}
