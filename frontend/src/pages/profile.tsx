import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";
import { Link, Outlet, useLocation, useOutletContext, useParams, useSearchParams } from "react-router";
import { profilePath } from "@/components/avatar";
import { BackButton } from "@/components/back-button";
import { ComparisonView } from "@/components/comparison";
import { ErrorState, Skeleton } from "@/components/feedback";
import { hasCollection, KINDS, ProfileCard, ProfileHeader, ProfileSections, ProfileSkeleton, SECTION_LINK } from "@/components/profile";
import { Halo } from "@/components/halo";
import { RecordFrames, WALL_GRID } from "@/components/record-frames";
import { EYES_GRID, EyesDetails, SKIN_GRID, SkinDetails } from "@/components/skin-case";
import { SearchField } from "@/components/ui/search-field";
import { Tab, Tabs } from "@/components/ui/tabs";
import type { Profile, ProfilePlaylist } from "@/lib/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@/lib/cover-size";
import { compact, compareNames, normalize } from "@/lib/format";
import { comparisonQuery, profilePlaylistsQuery, profileQuery, skinsQuery } from "@/lib/queries";
import { areEyes } from "@/lib/eyes/names";
import { isKnown, skinOf } from "@/lib/trophies";
import { WornSkin } from "@/lib/worn-skin";

export function ProfilePage() {
  const username = useParams().username ?? "";
  const { data: profile } = useQuery(profileQuery(username));
  const colours = profile && !profile.hidden && (profile.favourites[0]?.cover_url ?? profile.albums[0]?.picture_med);
  return (
    <div className="@container/profile relative isolate">
      <div className="pointer-events-none absolute inset-x-[-50vw] -top-8 -z-10 h-112 overflow-hidden mask-b-from-20%" aria-hidden>
        {colours && <Halo key={username} src={thumbnail(colours)} opacity={0.35} className="scale-150 saturate-150" />}
      </div>
      {/* In the corner of the page, over the round picture: it takes no line, except on a phone. */}
      <div className="sm:absolute sm:top-1 sm:left-0 lg:-top-5">
        <BackButton key={username} />
      </div>
      <ProfileContent username={username} />
    </div>
  );
}

function ProfileContent({ username }: { username: string }) {
  const { data: profile, error, refetch } = useQuery(profileQuery(username));
  if (error && !profile) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!profile) return <ProfileSkeleton />;

  return (
    <WornSkin value={profile.user.record_skin}>
      <title>{`${profile.user.username} · Choosy`}</title>
      <ProfileHeader profile={profile} />
      {!profile.hidden && (
        <>
          <ProfileTabs profile={profile} />
          <Outlet context={profile} />
        </>
      )}
    </WornSkin>
  );
}

const useProfile = () => useOutletContext<Profile>();

function ProfileTabs({ profile }: { profile: Profile }) {
  const client = useQueryClient();
  const home = profilePath(profile.user.username);
  // Not NavLink: it misses the names that are encoded in the address.
  const current = useLocation().pathname.split("/")[3] ?? "";
  const kinds = KINDS.map((k) => ({ ...k, count: profile[`nb_${k.path}`] })).filter((k) => k.count > 0);
  const compared = profile.compatibility !== null;
  if (kinds.length === 0 && !hasCollection(profile)) return null;
  return (
    <Tabs label="Profile">
      <Tab to={home} active={current === ""}>Overview</Tab>
      {compared && (
        <Tab to={`${home}/compatibility`} active={current === "compatibility"} load={() => void client.prefetchQuery(comparisonQuery(profile.user.username))}>
          Compatibility
        </Tab>
      )}
      {hasCollection(profile) && (
        <Tab
          to={`${home}/collection`}
          active={current === "collection"}
          load={() => kinds.forEach(({ kind }) => void client.prefetchQuery(profilePlaylistsQuery(profile.user.username, kind)))}
        >
          Collection
        </Tab>
      )}
      {kinds.map(({ path, kind, title, count }) => (
        <Tab
          key={path}
          to={`${home}/${path}`}
          active={current === path}
          load={() => void client.prefetchQuery(profilePlaylistsQuery(profile.user.username, kind))}
        >
          {title} <span className="ml-1 tabular-nums opacity-60">{compact(count)}</span>
        </Tab>
      ))}
    </Tabs>
  );
}

export function ProfileOverview() {
  return <ProfileSections profile={useProfile()} />;
}

/** Everything that brings me and this person together, or sets us apart. */
export function ProfileComparison() {
  const { user } = useProfile();
  const { data, error, refetch } = useQuery(comparisonQuery(user.username));
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (data === undefined) return <Skeleton className="h-72 rounded-3xl" />;
  if (!data) return <p className="py-12 text-center text-muted-foreground">Rank the same album or playlist, each on your side, to compare your tastes.</p>;
  return <ComparisonView comparison={data} person={user} />;
}

/** The skins this person found and how, those of the eyes apart, then their records on the wall: the order of the Collection page. */
export function ProfileCollection() {
  const { user, relation, skins, records } = useProfile();
  const albums = useQuery(profilePlaylistsQuery(user.username, "album"));
  const playlists = useQuery(profilePlaylistsQuery(user.username, "playlist"));
  // What earns a skin is the same for everyone.
  const { data: feats } = useQuery(skinsQuery);
  const found = ["classic", ...skins].filter(isKnown);
  const eyes = skins.filter(areEyes);
  const worn = skinOf(user.record_skin);
  const howOf = (name: string) => feats?.find((skin) => skin.name === name)?.how;
  const failed = [albums, playlists].find((list) => list.error && !list.data);
  const hasRecords = Object.values(records).some((n) => n > 0);
  return (
    <div className="flex flex-col gap-12">
      <section aria-label="Skins">
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <h2 className="text-2xl">Skins</h2>
          {relation === "self" && (
            <Link to="/collection" className={SECTION_LINK}>
              Change skin
            </Link>
          )}
        </div>
        <ul className={SKIN_GRID}>
          {found.map((name) => (
            <li key={name} className={cn("group flex flex-col items-center gap-3 rounded-2xl bg-card px-3 py-4", name === worn && "ring-2 ring-primary")}>
              <SkinDetails name={name} how={howOf(name)} />
            </li>
          ))}
        </ul>
      </section>
      {eyes.length > 0 && (
        <section aria-label="Eyes">
          <h2 className="mb-5 text-2xl">Eyes</h2>
          <ul className={EYES_GRID}>
            {eyes.map((name) => (
              <li key={name} className="group flex flex-col items-center gap-3 rounded-2xl bg-card px-3 py-4">
                <EyesDetails name={name} how={howOf(name)} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {hasRecords && (
        <section aria-label="Records">
          <h2 className="mb-5 text-2xl">Records</h2>
          {failed ? (
            <ErrorState error={failed.error!} onRetry={() => void failed.refetch()} />
          ) : albums.data && playlists.data ? (
            <RecordFrames label={`Records of ${user.username}`} playlists={[...albums.data, ...playlists.data]} worn={worn} found={found} />
          ) : (
            <div className={WALL_GRID} aria-label="Loading">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="aspect-4/5 rounded-2xl" />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

type Sort = "duels" | "recent" | "title" | "artist";
const SORTS: Record<Sort, { label: string; order: (a: ProfilePlaylist, b: ProfilePlaylist) => number }> = {
  duels: { label: "Most ranked", order: (a, b) => b.nb_comparisons - a.nb_comparisons },
  recent: { label: "Newest", order: (a, b) => b.created_at.localeCompare(a.created_at) },
  title: { label: "Title", order: (a, b) => compareNames(a.title, b.title) },
  artist: { label: "Artist", order: (a, b) => compareNames(a.artist ?? "", b.artist ?? "") || compareNames(a.title, b.title) },
};

/** Every album or every playlist. The search and the order are in the address, so that Back finds them again. */
export function ProfileList({ kind }: { kind: ProfilePlaylist["kind"] }) {
  const { user, relation } = useProfile();
  const { data, error, refetch } = useQuery(profilePlaylistsQuery(user.username, kind));
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("q") ?? "");
  const needle = normalize(useDeferredValue(search));
  const sorts = (Object.keys(SORTS) as Sort[]).filter((s) => s !== "artist" || kind === "album");
  const [sort, setSort] = useState(sorts.find((s) => s === params.get("sort")) ?? "duels");
  const show = (q: string, order: Sort) => {
    setSearch(q);
    setSort(order);
    setParams({ ...(q && { q }), ...(order !== "duels" && { sort: order }) }, { replace: true, preventScrollReset: true });
  };

  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <ListSkeleton />;
  const shown = data.filter((p) => normalize(`${p.title} ${p.artist ?? ""}`).includes(needle)).sort(SORTS[sort].order);
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <SearchField
          label="Search"
          placeholder={kind === "album" ? "Search an album or an artist" : "Search a playlist"}
          value={search}
          onChange={(q) => show(q, sort)}
          className="w-full sm:w-80"
        />
        <div role="group" aria-label="Order" className="flex gap-1">
          {sorts.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={s === sort}
              onClick={() => show(search, s)}
              className="rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-elevated aria-pressed:text-foreground"
            >
              {SORTS[s].label}
            </button>
          ))}
        </div>
      </div>
      {shown.length === 0 && <p className="py-12 text-center text-muted-foreground">{search ? `Nothing matches “${search}”.` : "Nothing here."}</p>}
      <ul className={LIST}>
        {shown.map((playlist) => (
          <ProfileCard key={playlist.playlist_id} playlist={playlist} isMine={relation === "self"} />
        ))}
      </ul>
    </>
  );
}

const LIST = "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 md:grid-cols-4 xl:grid-cols-6";
function ListSkeleton() {
  return (
    <div className={LIST} aria-label="Loading">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="aspect-square" />
      ))}
    </div>
  );
}
