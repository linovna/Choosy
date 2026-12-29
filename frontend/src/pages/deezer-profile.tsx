import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DiscAlbumIcon } from "lucide-react";
import { memo, useCallback, useDeferredValue, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { useShell } from "@/components/app-shell";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback";
import { DENSE, PickTile, PicksBar, useImportPicks, WALL, WallBadge, WallBadges } from "@/components/picks";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { api, type DeezerList, type DeezerProfile } from "@choosy/shared/api";
import { compact, normalize } from "@choosy/shared/format";
import { phrase, t } from "@choosy/shared/i18n";
import { deezerProfileQuery, meQuery, playlistsQuery, useMe } from "@choosy/shared/queries";

/** Some at a time: each one asks Deezer, for half a minute in all. The server allows a few more in a minute. */
export const MAX_PICKS = 20;

/** Up to there, the whole wall is seen at a glance. */
const SEARCH_FROM = 13;

const keyOf = (list: Pick<DeezerList, "kind" | "deezer_id">) => `${list.kind}/${list.deezer_id}`;

/** What someone has on Deezer, to pick what they want to rank. */
export function DeezerProfilePage() {
  const { openImport } = useShell();
  const { data: me } = useMe();
  const known = me?.deezer_profile_id != null;
  const { data: profile, error, refetch } = useQuery({ ...deezerProfileQuery, enabled: known });

  return (
    <>
      <title>{t("{page} · Choosy", { page: t("Import from Deezer") })}</title>
      {me && !known ? (
        <EmptyState icon={<DiscAlbumIcon />} title={t("No Deezer profile yet")} action={<Button onClick={() => openImport()}>{t("Import from Deezer")}</Button>} />
      ) : error && !profile ? (
        <>
          <ErrorState error={error} onRetry={() => void refetch()} />
          <div className="flex justify-center">
            <ProfileActions />
          </div>
        </>
      ) : !profile ? (
        <div className={`${WALL} pt-6`} aria-label={t("Loading")}>
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="aspect-square" />
          ))}
        </div>
      ) : (
        // Another profile starts afresh.
        <Wall key={profile.deezer_id} profile={profile} />
      )}
    </>
  );
}

const PARTS = { albums: phrase("Albums"), playlists: phrase("Playlists"), followed: phrase("Followed playlists") };

function Wall({ profile }: { profile: DeezerProfile }) {
  const groups = [
    { part: "albums" as const, items: profile.albums },
    { part: "playlists" as const, items: profile.playlists.filter((p) => !p.is_followed) },
    { part: "followed" as const, items: profile.playlists.filter((p) => p.is_followed) },
  ].filter(({ items }) => items.length > 0);
  const [shown, setShown] = useState(groups[0]?.part);
  const [search, setSearch] = useState("");
  const needle = normalize(useDeferredValue(search));
  const [picks, setPicks] = useState<DeezerList[]>([]);
  const { data: playlists } = useQuery(playlistsQuery);
  const mine = new Set(playlists?.filter((p) => p.role === "owner").map(keyOf));
  const start = useImportPicks();
  const full = picks.length === MAX_PICKS;
  // By name, not by object: the wall is asked again when one comes back to the page.
  const pickedKeys = new Set(picks.map(keyOf));

  const { reset } = start;
  const toggle = useCallback(
    (list: DeezerList, picked: boolean) => {
      reset();
      setPicks((all) => (picked ? all.filter((p) => keyOf(p) !== keyOf(list)) : [...all, list]));
    },
    [reset],
  );

  const found = groups.map((group) => ({ ...group, items: group.items.filter((l) => normalize(`${l.title} ${l.author ?? ""}`).includes(needle)) }));
  const wall = found.find(({ part }) => part === shown)?.items ?? [];
  const total = profile.albums.length + profile.playlists.length;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pt-6">
        <div className="min-w-0">
          <h1 className="text-3xl sm:text-4xl">{t("What do you want to rank?")}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
            <span className="mr-2 wrap-anywhere">{t("From {name} on Deezer", { name: profile.name })}</span>
            <ProfileActions disabled={start.isPending} />
          </div>
        </div>
        {total >= SEARCH_FROM && (
          <SearchField label={t("Search in this profile")} placeholder={t("Title or artist")} value={search} onChange={setSearch} className="w-full sm:w-64" />
        )}
      </div>
      {total === 0 ? (
        <EmptyState icon={<DiscAlbumIcon />} title={t("This profile has no favourite album nor public playlist")} />
      ) : (
        <>
          <WallBadges className="mt-3">
            {found.map(({ part, items }) => (
              <WallBadge key={part} aria-pressed={part === shown} onClick={() => setShown(part)}>
                {t(PARTS[part])} <span className="ml-1 tabular-nums opacity-60">{compact(items.length)}</span>
              </WallBadge>
            ))}
          </WallBadges>
          {wall.length === 0 && <p className="text-muted-foreground">{t("Nothing matches “{text}” here.", { text: search.trim() })}</p>}
          <ul className={WALL}>
            {wall.map((list) => {
              const picked = pickedKeys.has(keyOf(list));
              return <Tile key={keyOf(list)} list={list} mine={mine.has(keyOf(list))} picked={picked} full={full && !picked} busy={start.isPending} onToggle={toggle} />;
            })}
          </ul>
          <PicksBar
            count={picks.length}
            full={full}
            start={start}
            onStart={() => start.mutate(picks.map(({ kind, deezer_id, title }) => ({ kind, id: deezer_id, title })))}
          />
        </>
      )}
    </>
  );
}

/** Another profile, or none. */
function ProfileActions({ disabled }: { disabled?: boolean }) {
  const { openImport } = useShell();
  const client = useQueryClient();
  const navigate = useNavigate();
  const forget = useMutation({
    mutationFn: api.forgetDeezerProfile,
    onSuccess: async () => {
      await navigate("/");
      client.setQueryData(meQuery.queryKey, (me) => me && { ...me, deezer_profile_id: null });
      client.removeQueries({ queryKey: deezerProfileQuery.queryKey });
      toast.success(t("Deezer profile forgotten"));
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => openImport()} disabled={disabled}>
        {t("Change")}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => forget.mutate()} busy={forget.isPending} disabled={disabled}>
        {t("Forget")}
      </Button>
    </>
  );
}

interface TileProps {
  list: DeezerList;
  /** Already imported. */
  mine: boolean;
  picked: boolean;
  /** No more can be picked, this one included. */
  full: boolean;
  busy: boolean;
  onToggle: (list: DeezerList, picked: boolean) => void;
}

/** There can be hundreds: a pick only draws its own again. */
const Tile = memo(function Tile({ list, mine, picked, full, busy, onToggle }: TileProps) {
  return (
    <li>
      <PickTile
        title={list.title}
        author={list.author}
        note={mine ? t("In your music") : undefined}
        cover={DENSE ? (list.picture_big ?? list.picture_med) : list.picture_med}
        picked={picked}
        locked={mine || full || busy}
        faded={mine || full}
        onToggle={() => onToggle(list, picked)}
      />
    </li>
  );
});
