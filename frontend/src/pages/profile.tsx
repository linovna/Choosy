import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";
import { Link, Outlet, useLocation, useOutletContext, useParams, useSearchParams } from "react-router";
import { BackButton } from "@/components/back-button";
import { ComparisonView } from "@/components/comparison";
import { ErrorState, Skeleton } from "@/components/feedback";
import { ClosedProfile, hasCollection, KINDS, ProfileCard, ProfileHeader, ProfileSections, ProfileSkeleton, SECTION_LINK } from "@/components/profile";
import { RecordFrames, WALL_GRID } from "@/components/record-frames";
import { EYES_GRID, EyesDetails, SKIN_GRID, SkinDetails } from "@/components/skin-case";
import { SearchField } from "@/components/ui/search-field";
import { Tab, Tabs } from "@/components/ui/tabs";
import type { Profile, ProfilePlaylist } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { compact, compareNames, normalize } from "@choosy/shared/format";
import { phrase, t, type Phrase } from "@choosy/shared/i18n";
import { codeIn, profilePath } from "@choosy/shared/profile-path";
import { comparisonQuery, profilePlaylistsQuery, profileQuery, skinsQuery } from "@choosy/shared/queries";
import { areEyes } from "@choosy/shared/eyes/names";
import { isKnown, wornOf } from "@choosy/shared/trophies/skins";
import { WornSkin } from "@/lib/worn-skin";

export function ProfilePage() {
  const code = codeIn(useParams().profile ?? "");
  return (
    <div className="@container/profile relative">
      {/* In the corner of the page, over the round picture: it takes no line, except on a phone. Above the header, which would take its clicks. */}
      <div className="z-10 sm:absolute sm:top-1 sm:left-0 lg:-top-5">
        <BackButton key={code} labelled />
      </div>
      <ProfileContent code={code} />
    </div>
  );
}

function ProfileContent({ code }: { code: string }) {
  const { data: profile, error, refetch } = useQuery(profileQuery(code));
  if (error && !profile) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!profile) return <ProfileSkeleton />;

  return (
    <WornSkin value={profile.user.record_skin}>
      <title>{t("{page} · Choosy", { page: profile.user.username })}</title>
      <ProfileHeader profile={profile} />
      {profile.hidden ? (
        <ClosedProfile person={profile.user} />
      ) : (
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
  const home = profilePath(profile.user);
  // Not NavLink: the name in the address may be an old one.
  const current = useLocation().pathname.split("/")[3] ?? "";
  const kinds = KINDS.map((k) => ({ ...k, count: profile[`nb_${k.path}`] })).filter((k) => k.count > 0);
  const compared = profile.compatibility !== null;
  if (kinds.length === 0 && !hasCollection(profile)) return null;
  return (
    <Tabs label={t("Profile")}>
      <Tab to={home} active={current === ""}>{t("Overview")}</Tab>
      {compared && (
        <Tab to={`${home}/compatibility`} active={current === "compatibility"} load={() => void client.prefetchQuery(comparisonQuery(profile.user.code))}>
          {t("Compatibility")}
        </Tab>
      )}
      {hasCollection(profile) && (
        <Tab
          to={`${home}/collection`}
          active={current === "collection"}
          load={() => kinds.forEach(({ kind }) => void client.prefetchQuery(profilePlaylistsQuery(profile.user.code, kind)))}
        >
          {t("Collection")}
        </Tab>
      )}
      {kinds.map(({ path, kind, title, count }) => (
        <Tab
          key={path}
          to={`${home}/${path}`}
          active={current === path}
          load={() => void client.prefetchQuery(profilePlaylistsQuery(profile.user.code, kind))}
        >
          {t(title)} <span className="ml-1 tabular-nums opacity-60">{compact(count)}</span>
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
  const { data, error, refetch } = useQuery(comparisonQuery(user.code));
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (data === undefined) return <Skeleton className="h-72 rounded-3xl" />;
  if (!data) return <p className="py-12 text-center text-muted-foreground">{t("Rank the same album or playlist, each on your side, to compare your tastes.")}</p>;
  return <ComparisonView comparison={data} person={user} />;
}

/** The skins this person found and how, those of the eyes apart, then their records on the wall: the order of the Collection page. */
export function ProfileCollection() {
  const { user, relation, skins, records } = useProfile();
  const albums = useQuery(profilePlaylistsQuery(user.code, "album"));
  const playlists = useQuery(profilePlaylistsQuery(user.code, "playlist"));
  // What earns a skin is the same for everyone.
  const { data: feats } = useQuery(skinsQuery);
  // Those I lack first: a reason to play, once one knows how to get them.
  const isMissing = (name: string) => relation !== "self" && feats?.find((skin) => skin.name === name)?.is_earned === false;
  const missingFirst = <T extends string>(names: T[]) => names.toSorted((a, b) => Number(isMissing(b)) - Number(isMissing(a)));
  const found = missingFirst(["classic", ...skins].filter(isKnown));
  const eyes = missingFirst(skins.filter(areEyes));
  const worn = wornOf(user.record_skin);
  const howOf = (name: string) => feats?.find((skin) => skin.name === name)?.how;
  const failed = [albums, playlists].find((list) => list.error && !list.data);
  const hasRecords = Object.values(records).some((n) => n > 0);
  return (
    <div className="flex flex-col gap-12">
      <section aria-label={t("Skins")}>
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <h2 className="text-2xl">{t("Skins")}</h2>
          {relation === "self" && (
            <Link to="/collection" className={SECTION_LINK}>
              {t("Change skin")}
            </Link>
          )}
        </div>
        <ul className={SKIN_GRID}>
          {found.map((name) => (
            <li key={name} className={cn("group flex flex-col items-center gap-3 rounded-2xl bg-card px-3 py-4", name === worn && "ring-2 ring-primary")}>
              <SkinDetails name={name} how={howOf(name)} isMissing={isMissing(name)} />
            </li>
          ))}
        </ul>
      </section>
      {eyes.length > 0 && (
        <section aria-label={t("Eyes")}>
          <h2 className="mb-5 text-2xl">{t("Eyes")}</h2>
          <ul className={EYES_GRID}>
            {eyes.map((name) => (
              <li key={name} className="group flex flex-col items-center gap-3 rounded-2xl bg-card px-3 py-4">
                <EyesDetails name={name} how={howOf(name)} isMissing={isMissing(name)} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {hasRecords && (
        <section aria-label={t("Records")}>
          <h2 className="mb-5 text-2xl">{t("Records")}</h2>
          {failed ? (
            <ErrorState error={failed.error!} onRetry={() => void failed.refetch()} />
          ) : albums.data && playlists.data ? (
            <RecordFrames label={t("Records of {name}", { name: user.username })} playlists={[...albums.data, ...playlists.data]} worn={worn} found={found} />
          ) : (
            <div className={WALL_GRID} aria-label={t("Loading")}>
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
const SORTS: Record<Sort, { label: Phrase; order: (a: ProfilePlaylist, b: ProfilePlaylist) => number }> = {
  duels: { label: phrase("Most ranked // by duels"), order: (a, b) => b.nb_comparisons - a.nb_comparisons },
  recent: { label: phrase("Newest"), order: (a, b) => b.created_at.localeCompare(a.created_at) },
  title: { label: phrase("Title"), order: (a, b) => compareNames(a.title, b.title) },
  artist: { label: phrase("Artist"), order: (a, b) => compareNames(a.artist ?? "", b.artist ?? "") || compareNames(a.title, b.title) },
};

/** Every album or every playlist. The search and the order are in the address, so that Back finds them again. */
export function ProfileList({ kind }: { kind: ProfilePlaylist["kind"] }) {
  const { user, relation } = useProfile();
  const { data, error, refetch } = useQuery(profilePlaylistsQuery(user.code, kind));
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
          label={t("Search")}
          placeholder={kind === "album" ? t("Search an album or an artist") : t("Search a playlist")}
          value={search}
          onChange={(q) => show(q, sort)}
          className="w-full sm:w-80"
        />
        <div role="group" aria-label={t("Order")} className="flex gap-1">
          {sorts.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={s === sort}
              onClick={() => show(search, s)}
              className="rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-elevated aria-pressed:text-foreground"
            >
              {t(SORTS[s].label)}
            </button>
          ))}
        </div>
      </div>
      {shown.length === 0 && <p className="py-12 text-center text-muted-foreground">{search ? t("Nothing matches “{search}”.", { search }) : t("Nothing here.")}</p>}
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
    <div className={LIST} aria-label={t("Loading")}>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="aspect-square" />
      ))}
    </div>
  );
}
