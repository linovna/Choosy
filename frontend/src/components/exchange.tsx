import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { AskToRank } from "@/components/ask-friend";
import { Cover } from "@/components/cover";
import { Button } from "@/components/ui/button";
import { useStartRanking } from "@/lib/use-my-album";
import type { Profile, ProfilePlaylist } from "@choosy/shared/api";
import { albumToAsk, exchangeTitle, musicToTry } from "@choosy/shared/friends";
import { playlistsQuery, profilePlaylistsQuery, useAsks } from "@choosy/shared/queries";
import { recordOf } from "@choosy/shared/ranking";

/** One music each: what they rank the most and I do not, and what I ranked best and they do not. */
export function Exchange({ profile: { user, relation, compatibility } }: { profile: Profile }) {
  const { data: mine } = useQuery(playlistsQuery);
  const { data: albums } = useQuery(profilePlaylistsQuery(user.code, "album"));
  const { data: playlists } = useQuery(profilePlaylistsQuery(user.code, "playlist"));
  const asks = useAsks();
  if (!mine || !albums || !playlists) return null;
  const theirs = [...albums, ...playlists];
  const forMe = musicToTry(theirs, mine);
  // Only a friend can be asked for something.
  const forThem = relation === "friends" && asks ? albumToAsk(user, theirs, mine, asks.sent) : undefined;
  if (!forMe && !forThem) return null;
  const title = exchangeTitle(compatibility?.score ?? null);
  return (
    <section aria-label={title}>
      <h2 className="mb-5 text-2xl">{title}</h2>
      <div className="grid gap-3 @2xl:grid-cols-2">
        {forMe && (
          <Music ranking={forMe} whom="For you" why={saidOf(forMe, `${user.username} has`, `${user.username} ranked it`)}>
            <RankIt key={forMe.playlist_id} ranking={forMe} />
          </Music>
        )}
        {forThem && (
          <Music ranking={forThem} whom={`For ${user.username}`} why={saidOf(forThem, "You have", "You ranked it")}>
            <AskToRank friend={user} playlist={forThem} />
          </Music>
        )}
      </div>
    </section>
  );
}

function saidOf(ranking: Parameters<typeof recordOf>[0], has: string, ranked: string) {
  const { record } = recordOf(ranking);
  return record ? `${has} a ${record} record on it` : ranked;
}

/** The cover and the words open the ranking, where its songs can be heard. */
function Music({ ranking, whom, why, children }: { ranking: Pick<ProfilePlaylist, "playlist_id" | "title" | "picture_med">; whom: string; why: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-4 rounded-3xl bg-card p-4">
      <Link to={`/playlists/${ranking.playlist_id}`} className="flex min-w-0 flex-1 items-center gap-4">
        <Cover src={ranking.picture_med} className="size-16 shrink-0" />
        <span className="min-w-0">
          <span className="block text-sm font-medium text-muted-foreground">{whom}</span>
          <span className="block truncate font-semibold">{ranking.title}</span>
          <span className="block text-sm text-muted-foreground">{why}</span>
        </span>
      </Link>
      {children}
    </div>
  );
}

function RankIt({ ranking }: { ranking: ProfilePlaylist }) {
  const navigate = useNavigate();
  const { start, isStarting } = useStartRanking(ranking, ({ playlist_id }) => void navigate(`/playlists/${playlist_id}/duel`));
  return (
    <Button size="sm" onClick={start} busy={isStarting} aria-label={`Rank ${ranking.title} too`} className="shrink-0">
      Rank it
    </Button>
  );
}
