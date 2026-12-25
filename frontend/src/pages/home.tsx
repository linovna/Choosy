import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense, useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import { useShell } from "@/components/app-shell";
import { ErrorState, Skeleton } from "@/components/feedback";
import { HomeLead, LeadSkeleton } from "@/components/home-lead";
import { FromFriends, KeepRanking } from "@/components/home-shelves";
import { LeadOption, MixCard } from "@/components/lead-options";
import { NewAnswers } from "@/components/new-answers";
import { NewSkins } from "@/components/new-skins";
import { SHELF_ITEM } from "@/components/shelf";
import type { Playlist, Suggestions } from "@/lib/api";
import { doses } from "@/lib/doses";
import { useEyesWon } from "@/lib/eyes-won";
import { homeRows, type HomeRow } from "@/lib/home-rows";
import { orReload } from "@/lib/load-app";
import { nextUp } from "@/lib/next-up";
import { isWaiting } from "@/lib/final";
import { finalQuery, playlistsQuery, toRankQuery, useFriendActivity, useInviteNews } from "@/lib/queries";

// With its long list of albums, only for those who have none. Imported from here, it shares the code already loaded.
const FirstAlbums = lazy(async () => ({ default: (await orReload(import("@/components/first-albums"))).FirstAlbums }));
// With the animation library, which only the duel loads otherwise: for the rare eyes just earned.
const EyesWon = lazy(async () => ({ default: (await orReload(import("@/components/eyes-won"))).EyesWon }));
// The same list, for another use: nothing above waits for it.
const SomethingNew = lazy(async () => ({ default: (await orReload(import("@/components/for-you"))).SomethingNew }));
const MoreFromArtist = lazy(async () => ({ default: (await orReload(import("@/components/for-you"))).MoreFromArtist }));

/** What to do now, in few covers. Everything one has is in `MusicPage`. */
export function HomePage() {
  const { openImport } = useShell();
  const { data: playlists, error, refetch } = useQuery(playlistsQuery);
  const { data: toRank, isPending } = useQuery(toRankQuery);
  // The first albums stay until the duel opens: the list, no longer empty, can come before it. Back here is another visit.
  const { key: visit } = useLocation();
  const [left, setLeft] = useState<string>();
  const picking = playlists?.length === 0 || left === visit;

  // Where the skins just earned are named.
  const eyesWon = useEyesWon(!picking && !!playlists);

  return (
    <>
      <title>Choosy</title>
      {eyesWon.eyes && (
        <Suspense>
          <EyesWon eyes={eyesWon.eyes} how={eyesWon.how} onClose={eyesWon.done} />
        </Suspense>
      )}
      {!picking && <h1 className="sr-only">Home</h1>}
      {error && !playlists ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : picking ? (
        <Suspense fallback={<HomeSkeleton />}>
          <FirstAlbums onImport={openImport} onLeave={() => setLeft(visit)} />
        </Suspense>
      ) : !playlists || isPending ? (
        <HomeSkeleton />
      ) : (
        // Without the suggestions of the server, the page does with what it knows.
        <Suggested playlists={playlists} toRank={toRank ?? { to_start: [], albums: [] }} />
      )}
    </>
  );
}

function Suggested({ playlists, toRank }: { playlists: Playlist[]; toRank: Suggestions }) {
  const { openImport } = useShell();
  const option = new URLSearchParams(useLocation().search).get("v");
  const { data: final } = useQuery(finalQuery);
  const waits = final !== undefined && isWaiting(final);
  const news = useInviteNews();
  const friends = useFriendActivity();
  const next = nextUp(playlists, toRank.to_start, doses.isResting);
  // Shown large: nowhere else.
  const single = playlists.filter((p) => p.nb_tracks >= 2).length === 1 ? (next.started[0] ?? next.untouched[0]) : undefined;
  const started = next.started.filter((p) => p !== single);
  const untouched = next.untouched.filter((p) => p !== single);
  const rows: Record<HomeRow, () => ReactNode> = {
    keep: () => (
      <KeepRanking
        started={option === "5" && !waits ? started.slice(1) : started}
        playlists={playlists}
        first={option === "6" && <MixCard playlists={playlists} started={started} />}
      />
    ),
    friends: () => <FromFriends friends={friends ?? []} />,
    new: () => <SomethingNew playlists={playlists} untouched={untouched} found={toRank.albums} friends={friends ?? []} onImport={openImport} />,
    artist: () => <MoreFromArtist playlists={playlists} />,
  };
  return (
    <div className="pt-4 lg:pt-0">
      {/* One piece of news at a time, the friends first: the others wait. */}
      <div className="mb-4 empty:hidden">{news.length > 0 ? <NewAnswers latest={news[0]!} /> : <NewSkins />}</div>
      {option ? <LeadOption option={option} playlists={playlists} started={started} /> : <HomeLead started={started} playlists={playlists} single={single} friends={friends} />}
      {/* The rows depend on what friends did: they come together rather than move. */}
      {friends && homeRows(started, friends, doses.isResting).map((row) => <Suspense key={row}>{rows[row]()}</Suspense>)}
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div aria-label="Loading" className="pt-4 lg:pt-0">
      <LeadSkeleton />
      <div className="flex gap-5 overflow-hidden">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={SHELF_ITEM}>
            <Skeleton className="aspect-square" />
            <Skeleton className="mt-3 h-4 w-2/3 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
