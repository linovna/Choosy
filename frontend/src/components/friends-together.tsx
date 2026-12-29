import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Link, useParams } from "react-router";
import { AlbumChart } from "@/components/album-chart";
import { Avatar } from "@/components/avatar";
import { ComparedWith, type Subject, useRival } from "@/components/compare";
import { ErrorState, Skeleton } from "@/components/feedback";
import { RatingHistoryChart } from "@/components/rating-history";
import { TrackList } from "@/components/track-list";
import { Ways } from "@/components/ways";
import type { RatingHistory, TogetherRanking } from "@choosy/shared/api";
import { allOf, plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { profilePath } from "@choosy/shared/profile-path";
import { friendRankingsQuery, friendsQuery, groupHistoryQuery, groupRankingQuery, playlistsQuery, togetherHistoryQuery, togetherQuery, tracksQuery, useMe } from "@choosy/shared/queries";
import { PODIUM_FROM } from "@choosy/shared/ranking";
import { keyOfGroup, useSongs, useVersions, type Version } from "@choosy/shared/versions";

const FACES = 5;

/** The ranking my friends and I make together of the music on the page. It is there by itself, once two of us are far enough. */
export function useTogether({ music: { kind, deezer_id }, mine }: Subject) {
  const { data: me } = useMe();
  const isMember = me !== undefined && !me.is_guest;
  // Asked already by the faces of the page: what they say spares a request that would bring nothing.
  const { data: friends } = useQuery({ ...friendsQuery, enabled: isMember });
  const { data: rankings } = useQuery({ ...friendRankingsQuery(kind, deezer_id), enabled: isMember && (friends?.friends.length ?? 0) > 0 });
  const nb = [...(rankings ?? []), mine].filter((p) => p && p.placement_progress >= PODIUM_FROM).length;
  const { data } = useQuery({ ...togetherQuery(kind, deezer_id), enabled: isMember && nb >= 2 });
  return data && data.people.length > 0 ? data : undefined;
}

interface TogetherProps {
  subject: Subject;
  title: string;
  /** Its address. The other ways to look at it are under it. */
  path: string;
  together: TogetherRanking;
  /** Where the button of the full screen goes. */
  corner: HTMLElement | null;
  /** The ranking itself. */
  children: ReactNode;
}

/** The ranking of a group, in the same ways as that of my friends and me. */
export function GroupTogether({ code, name, subject, title, path, corner }: Omit<TogetherProps, "together" | "children"> & { code: string; name: string }) {
  const { kind, deezer_id } = subject.music;
  const { data, error, refetch } = useQuery(groupRankingQuery(code, kind, deezer_id));
  const rival = useRival(subject, keyOfGroup(code));
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-72" />;
  if (data.tracks.length === 0)
    return (
      <>
        <p className="mb-4 text-sm text-muted-foreground">{t("The ranking of the group appears once two members have ranked enough of the same songs.")}</p>
        <Mine subject={subject} />
      </>
    );
  return (
    <Together subject={subject} title={title} path={path} together={data} corner={corner} group={{ code, name }}>
      <TrackList subject={subject} tracks={data.tracks} search="" hasPodium rival={rival} />
    </Together>
  );
}

/** What a song has without any duel, for a list of rankings. */
const NOT_RANKED = { doubt: 0, tie_group: null, one_in: null, wins: 0, losses: 0, draws: 0 };

/** Until there is a ranking of the group: mine, or the songs in the order of the album or of the playlist. */
function Mine({ subject }: { subject: Subject }) {
  const { music, mine } = subject;
  // Not before it is known that I have none: the songs may have to come from Deezer.
  const { isPending } = useQuery(playlistsQuery);
  const me = useVersions(music, mine).find((v) => v.key === "me");
  const ranked = useQuery({ ...tracksQuery(mine?.playlist_id ?? 0), enabled: mine !== undefined });
  const inOrder = useSongs(isPending || mine ? undefined : me);
  const { error, refetch } = mine ? ranked : inOrder;
  const tracks = mine ? ranked.data : inOrder.data?.map((song) => ({ ...NOT_RANKED, ...song }));
  if (error && !tracks) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!tracks) return <Skeleton className="h-72" />;
  return (
    <>
      {me && <h2 className="text-lg">{me.title}</h2>}
      {me?.isUnranked && <p className="mb-3 text-sm text-muted-foreground">{me.told}</p>}
      <TrackList subject={subject} tracks={tracks} search="" hasPodium={false} rival={undefined} />
    </>
  );
}

/** A ranking made together, and the same other ways to look at it as mine has. */
export function Together({ subject, title, path, together, corner, group, children }: TogetherProps & { group?: { code: string; name: string } }) {
  const client = useQueryClient();
  const { as } = useParams();
  const { kind, deezer_id } = subject.music;
  const shown = as === "history" || (as === "chart" && kind === "album") ? as : "ranking";
  const past = group ? groupHistoryQuery(group.code, kind, deezer_id) : togetherHistoryQuery(kind, deezer_id);
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <WhoCounts subject={subject} together={together} isList={shown === "ranking"} shown={group ? keyOfGroup(group.code) : "us"} />
        <Ways
          label={group ? t("Views of the ranking of {name}", { name: group.name }) : t("Views of our ranking")}
          ways={[
            { to: path, name: t("Ranking"), active: shown === "ranking" },
            ...(kind === "album" ? [{ to: `${path}/chart`, name: t("Track by track"), active: shown === "chart" }] : []),
            { to: `${path}/history`, name: t("History"), active: shown === "history", load: () => void client.prefetchQuery(past) },
          ]}
        />
      </div>
      {shown === "chart" ? <AlbumChart tracks={together.tracks} /> : shown === "history" ? <OurHistory title={title} past={past} together={together} corner={corner} /> : children}
    </>
  );
}

function OurHistory({ title, past, together, corner }: Pick<TogetherProps, "title" | "together" | "corner"> & { past: ReturnType<typeof groupHistoryQuery> | ReturnType<typeof togetherHistoryQuery> }) {
  const { data, error, refetch } = useQuery<RatingHistory>({ queryKey: past.queryKey, queryFn: past.queryFn as () => Promise<RatingHistory>, staleTime: 0 });
  if (data) return <RatingHistoryChart title={title} history={data} tracks={together.tracks} corner={corner} />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  return (
    <div aria-label={t("Loading")}>
      <Skeleton className="mt-7 mb-24 h-72 sm:h-96" />
    </div>
  );
}

/** Whose duels it is made of. It differs with who looks. */
function WhoCounts({ subject, together: { people, tracks, nb_people = people.length }, isList, shown }: { subject: Subject; together: TogetherRanking & { nb_people?: number }; isList: boolean; shown: Version["key"] }) {
  const { data: me } = useMe();
  const others = people.filter((p) => p.user_id !== me?.user_id);
  // Each duel is told by both of its tracks.
  const duels = tracks.reduce((sum, t) => sum + t.matches_played, 0) / 2;
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ul className="flex shrink-0 -space-x-2" aria-label={t("Whose duels count")}>
        {people.slice(0, FACES).map((p) => (
          <li key={p.user_id} className="max-sm:nth-[n+4]:hidden">
            {/* A guest has no profile, and sees that of nobody. */}
            {p.is_guest || me?.is_guest ? (
              <span data-tip={p.username} className="block rounded-full ring-2 ring-page">
                <Avatar person={p} />
              </span>
            ) : (
              <Link to={profilePath(p)} aria-label={t("Profile of {name}", { name: p.username })} data-tip={p.username} className="relative block rounded-full ring-2 ring-page transition-transform hover:z-10 hover:-translate-y-0.5 focus-visible:z-10 motion-reduce:transition-none">
                <Avatar person={p} />
              </Link>
            )}
          </li>
        ))}
      </ul>
      <div className="min-w-0">
        <p className="font-semibold wrap-break-word" data-tip={others.length > 3 ? allOf(others.map((p) => p.username).slice(0, 20)) : undefined}>
          {nb_people > people.length ? plural(nb_people, "person", "people") : allOf(others.map((p) => p.username), others.length < people.length ? t("you") : undefined)}
        </p>
        <div className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
          {t("{duels} together", { duels: plural(duels, "duel") })}
          {isList && <ComparedWith subject={subject} shown={shown} />}
        </div>
      </div>
    </div>
  );
}
