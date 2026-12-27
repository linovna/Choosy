import { useQuery } from "@tanstack/react-query";
import { XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { AskToRank } from "@/components/ask-friend";
import { Cover } from "@/components/cover";
import { Button } from "@/components/ui/button";
import { useDismiss } from "@/lib/put-away";
import { useStartRanking } from "@/lib/use-my-album";
import type { Profile, ProfilePlaylist } from "@choosy/shared/api";
import { albumToAsk, exchangeReason, exchangeTitle, musicToTry } from "@choosy/shared/friends";
import { t } from "@choosy/shared/i18n";
import { playlistsQuery, profilePlaylistsQuery, useAsks } from "@choosy/shared/queries";

/** One music each: what they rank the most and I do not, and what I ranked best and they do not. Put away, it leaves its place to the next one. */
export function Exchange({ profile: { user, relation, compatibility } }: { profile: Profile }) {
  const { data: mine } = useQuery(playlistsQuery);
  const { data: albums } = useQuery(profilePlaylistsQuery(user.code, "album"));
  const { data: playlists } = useQuery(profilePlaylistsQuery(user.code, "playlist"));
  const asks = useAsks();
  const { isAway, isKnown, dismiss } = useDismiss();
  if (!mine || !isKnown || !albums || !playlists) return null;
  const theirs = [...albums, ...playlists];
  const forMe = musicToTry(theirs, mine, isAway);
  // Only a friend can be asked for something.
  const forThem = relation === "friends" && asks ? albumToAsk(user, theirs, mine, asks.sent, isAway) : undefined;
  if (!forMe && !forThem) return null;
  const title = exchangeTitle(compatibility?.score ?? null);
  return (
    <section aria-label={title}>
      <h2 className="mb-5 text-2xl">{title}</h2>
      <div className="grid gap-3 @2xl:grid-cols-2">
        {forMe && (
          <Music
            ranking={forMe}
            whom={t("For you")}
            why={exchangeReason(forMe, false)}
            awayLabel={t("Not interested in {title}", { title: forMe.title })}
            onPutAway={() => dismiss(forMe.kind, forMe.deezer_id)}
          >
            <RankIt key={forMe.playlist_id} ranking={forMe} />
          </Music>
        )}
        {forThem && (
          <Music
            ranking={forThem}
            whom={t("For {name}", { name: user.username })}
            why={exchangeReason(forThem, true)}
            awayLabel={t("Not {title} for {name}", { title: forThem.title, name: user.username })}
            onPutAway={() => dismiss(forThem.kind, forThem.deezer_id, user.user_id)}
          >
            <AskToRank friend={user} playlist={forThem} />
          </Music>
        )}
      </div>
    </section>
  );
}

interface MusicProps {
  ranking: Pick<ProfilePlaylist, "playlist_id" | "title" | "picture_med">;
  whom: string;
  why: string;
  awayLabel: string;
  onPutAway: () => void;
  children: ReactNode;
}

/** The cover and the words open the ranking, where its songs can be heard. */
function Music({ ranking, whom, why, awayLabel, onPutAway, children }: MusicProps) {
  return (
    <div className="flex items-center gap-4 rounded-3xl bg-card p-4">
      <Link to={`/playlists/${ranking.playlist_id}`} className="flex min-w-0 flex-1 items-center gap-4">
        <Cover src={ranking.picture_med} className="size-16 shrink-0" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-muted-foreground">{whom}</span>
          <span className="block truncate font-semibold">{ranking.title}</span>
          <span className="block truncate text-sm text-muted-foreground">{why}</span>
        </span>
      </Link>
      {/* Above the button, it takes nothing from the words. */}
      <div className="flex shrink-0 flex-col items-end gap-1">
        <Button variant="ghost" size="icon-sm" onClick={onPutAway} aria-label={awayLabel} className="-mt-1 -mr-1">
          <XIcon />
        </Button>
        {children}
      </div>
    </div>
  );
}

function RankIt({ ranking }: { ranking: ProfilePlaylist }) {
  const navigate = useNavigate();
  const { start, isStarting } = useStartRanking(ranking, ({ playlist_id }) => void navigate(`/playlists/${playlist_id}/duel`));
  return (
    <Button size="sm" onClick={start} busy={isStarting} aria-label={t("Rank {title} too", { title: ranking.title })} className="shrink-0">
      {t("Rank it")}
    </Button>
  );
}
