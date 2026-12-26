import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Link, useParams } from "react-router";
import { AlbumChart } from "@/components/album-chart";
import { Avatar } from "@/components/avatar";
import { ComparedWith, useMine } from "@/components/compare";
import { ErrorState, Skeleton } from "@/components/feedback";
import { RatingHistoryChart } from "@/components/rating-history";
import type { Playlist, TogetherRanking } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { allOf, plural } from "@choosy/shared/format";
import { onIntent } from "@/lib/intent";
import { profilePath } from "@choosy/shared/profile-path";
import { friendRankingsQuery, friendsQuery, togetherHistoryQuery, togetherQuery, useMe } from "@choosy/shared/queries";
import { PODIUM_FROM } from "@choosy/shared/ranking";

const FACES = 5;

/** The ranking my friends and I make together of the music on the page. It is there by itself, once two of us are far enough. */
export function useTogether(playlist: Playlist) {
  const { kind, deezer_id } = playlist;
  const { data: me } = useMe();
  const isMember = me !== undefined && !me.is_guest;
  const theirs = useMine(playlist);
  const mine = playlist.role === "viewer" ? theirs : playlist;
  // Asked already by the faces of the page: what they say spares a request that would bring nothing.
  const { data: friends } = useQuery({ ...friendsQuery, enabled: isMember });
  const { data: rankings } = useQuery({ ...friendRankingsQuery(kind, deezer_id), enabled: isMember && (friends?.friends.length ?? 0) > 0 });
  const nb = [...(rankings ?? []), mine].filter((p) => p && p.placement_progress >= PODIUM_FROM).length;
  const { data } = useQuery({ ...togetherQuery(kind, deezer_id), enabled: isMember && nb >= 2 });
  return data && data.people.length > 0 ? data : undefined;
}

interface FriendsTogetherProps {
  playlist: Playlist;
  together: TogetherRanking;
  /** Where the button of the full screen goes. */
  corner: HTMLElement | null;
  /** The ranking itself. */
  children: ReactNode;
}

/** That ranking, and the same other ways to look at it as mine has. */
export function FriendsTogether({ playlist, together, corner, children }: FriendsTogetherProps) {
  const client = useQueryClient();
  const { as } = useParams();
  const { playlist_id: id, kind, deezer_id, title } = playlist;
  const history = togetherHistoryQuery(kind, deezer_id);
  const shown = as === "history" || (as === "chart" && kind === "album") ? as : "ranking";
  const way = (to: typeof shown, name: string, load?: () => void) => (
    <Link
      to={`/playlists/${id}/friends${to === "ranking" ? "" : `/${to}`}`}
      aria-current={shown === to ? "page" : undefined}
      replace
      preventScrollReset
      {...(load && onIntent(load))}
      className={cn("rounded-full px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground", shown === to && "bg-foreground/12 text-foreground")}
    >
      {name}
    </Link>
  );
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <WhoCounts playlist={playlist} together={together} isList={shown === "ranking"} />
        <nav aria-label="Views of our ranking" className="-ml-1.5 flex gap-1">
          {way("ranking", "Ranking")}
          {kind === "album" && way("chart", "Track by track")}
          {way("history", "History", () => void client.prefetchQuery(history))}
        </nav>
      </div>
      {shown === "chart" ? <AlbumChart tracks={together.tracks} /> : shown === "history" ? <OurHistory title={title} playlist={playlist} together={together} corner={corner} /> : children}
    </>
  );
}

function OurHistory({ title, playlist: { kind, deezer_id }, together, corner }: Omit<FriendsTogetherProps, "children"> & { title: string }) {
  const { data, error, refetch } = useQuery(togetherHistoryQuery(kind, deezer_id));
  if (data) return <RatingHistoryChart title={title} history={data} tracks={together.tracks} corner={corner} />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  return (
    <div aria-label="Loading">
      <Skeleton className="mt-7 mb-24 h-72 sm:h-96" />
    </div>
  );
}

/** Whose duels it is made of. It differs with who looks. */
function WhoCounts({ playlist, together: { people, tracks }, isList }: { playlist: Playlist; together: TogetherRanking; isList: boolean }) {
  const { data: me } = useMe();
  const others = people.filter((p) => p.user_id !== me?.user_id);
  // Each duel is told by both of its tracks.
  const duels = tracks.reduce((sum, t) => sum + t.matches_played, 0) / 2;
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ul className="flex shrink-0 -space-x-2" aria-label="Whose duels count">
        {people.slice(0, FACES).map((p) => (
          <li key={p.user_id} className="max-sm:nth-[n+4]:hidden">
            <Link to={profilePath(p)} aria-label={`Profile of ${p.username}`} data-tip={p.username} className="relative block rounded-full ring-2 ring-page transition-transform hover:z-10 hover:-translate-y-0.5 focus-visible:z-10 motion-reduce:transition-none">
              <Avatar person={p} />
            </Link>
          </li>
        ))}
      </ul>
      <div className="min-w-0">
        <p className="font-semibold wrap-break-word" data-tip={others.length > 3 ? allOf(others.map((p) => p.username).slice(0, 20)) : undefined}>
          {allOf(others.map((p) => p.username), others.length < people.length ? "you" : undefined)}
        </p>
        <div className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
          {plural(duels, "duel")} together
          {isList && <ComparedWith playlist={playlist} ofFriends />}
        </div>
      </div>
    </div>
  );
}
