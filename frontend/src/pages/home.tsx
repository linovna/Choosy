import { useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import { useShell } from "@/components/app-shell";
import { Clearest } from "@/components/clearest";
import { ErrorState, Skeleton } from "@/components/feedback";
import { HomeLead, LeadSkeleton } from "@/components/home-lead";
import { FromFriends, KeepRanking } from "@/components/home-shelves";
import { News } from "@/components/home-news";
import { SHELF_ITEM } from "@/components/shelf";
import type { FriendActivity, Playlist } from "@choosy/shared/api";
import { doses } from "@choosy/shared/doses";
import { useEyesWon } from "@/lib/eyes-won";
import { orReload } from "@/lib/load-app";
import { useDismiss } from "@/lib/put-away";
import { useHomeMemory, wasHeard } from "@choosy/shared/home-memory";
import { useHomeNews } from "@choosy/shared/home-news";
import { homeOrder, homeOrderSoFar, idleDaysOf, type HomePart } from "@choosy/shared/home-order";
import { songToShow } from "@choosy/shared/home-today";
import { t } from "@choosy/shared/i18n";
import { nextUp } from "@choosy/shared/next-up";
import { recordOf } from "@choosy/shared/ranking";
import { useWeeklyAlbum } from "@choosy/shared/weekly-album";
import { homeTodayQuery, playlistsQuery, toRankQuery, useFriendActivity, useMe } from "@choosy/shared/queries";

// With its long list of albums, only for those who have none. Imported from here, it shares the code already loaded.
const FirstAlbums = lazy(async () => ({ default: (await orReload(import("@/components/first-albums"))).FirstAlbums }));
// With the animation library, which only the duel loads otherwise: for the rare eyes just earned.
const EyesWon = lazy(async () => ({ default: (await orReload(import("@/components/eyes-won"))).EyesWon }));
// The same list, for another use: nothing above waits for it.
const SomethingNew = lazy(async () => ({ default: (await orReload(import("@/components/for-you"))).SomethingNew }));
const MoreFromArtist = lazy(async () => ({ default: (await orReload(import("@/components/for-you"))).MoreFromArtist }));

const Split = lazy(async () => ({ default: (await orReload(import("@/components/home-today"))).Split }));
const Loves = lazy(async () => ({ default: (await orReload(import("@/components/home-today"))).Loves }));
const DaySong = lazy(async () => ({ default: (await orReload(import("@/components/home-today"))).DaySong }));
const LivingGroup = lazy(async () => ({ default: (await orReload(import("@/components/home-today"))).LivingGroup }));

/** Quick answers come together, each part at its best place. After this long, in milliseconds, what is there shows without the others. */
const TOGETHER = 700;

/** What to do now, in few covers. Everything one has is in `MusicPage`. */
export function HomePage() {
  const { openImport } = useShell();
  const { data: playlists, error, refetch } = useQuery(playlistsQuery);
  // The first albums stay until the duel opens: the list, no longer empty, can come before it. Back here is another visit.
  const { key: visit } = useLocation();
  const [left, setLeft] = useState<string>();
  const picking = playlists?.length === 0 || left === visit;

  const eyesWon = useEyesWon(!picking && !!playlists);

  return (
    <>
      <title>Choosy</title>
      {eyesWon.eyes && (
        <Suspense>
          <EyesWon eyes={eyesWon.eyes} how={eyesWon.how} onClose={eyesWon.done} />
        </Suspense>
      )}
      {!picking && <h1 className="sr-only">{t("Home")}</h1>}
      {error && !playlists ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : picking ? (
        <Suspense fallback={<HomeSkeleton />}>
          <FirstAlbums onImport={() => openImport()} onLeave={() => setLeft(visit)} />
        </Suspense>
      ) : !playlists ? (
        <HomeSkeleton />
      ) : (
        <Suggested playlists={playlists} celebrated={eyesWon.told} />
      )}
    </>
  );
}

function Suggested({ playlists, celebrated }: { playlists: Playlist[]; celebrated: string[] }) {
  const { openImport } = useShell();
  const { data: me } = useMe();
  const { news, opened } = useHomeNews(true, celebrated);
  const memory = useHomeMemory(me?.user_id ?? 0);
  const activity = useFriendActivity();
  const { data: today, isPending: isChoosing } = useQuery(homeTodayQuery());
  // If they fail, the page does with what it knows.
  const { data: toRank, isPending: isFinding } = useQuery(toRankQuery);
  const weekly = useWeeklyAlbum();
  const { isAway, isKnown, dismiss } = useDismiss();
  const split = today?.duel;
  const splitOn = split && playlists.find((p) => p.playlist_id === split.playlist_id);
  // Once it is read, nothing moves, even to come back to it with Back. Another visit has its own.
  const { key: visit } = useLocation();
  const kept = useQueryClient();
  const [order, setOrder] = useState(() => kept.getQueryData<HomePart[]>(["home-order", visit]));
  const isMine = ({ kind, deezer_id }: FriendActivity) => playlists.some((p) => p.kind === kind && p.deezer_id === deezer_id);
  // Not twice on the page.
  const ofFriends = isKnown ? activity?.filter((music) => isMine(music) || !isAway(music.kind, music.deezer_id)) : undefined;
  const loved = isKnown ? songToShow(today, playlists, isAway) : null;
  const isLoved = (music: FriendActivity) => music.kind === loved?.kind && music.deezer_id === loved.deezer_id;
  // The news of my friends give way to their song, unless it comes after them.
  const isTold = order?.includes("friends") && !order.includes("loves") && ofFriends?.some(isLoved);
  const song = isTold ? null : loved;
  const friends = song ? ofFriends?.filter((music) => !isLoved(music)) : ofFriends;
  const next = nextUp(playlists, toRank?.to_start ?? [], doses.isResting);
  // Shown large: nowhere else.
  const single = playlists.filter((p) => p.nb_tracks >= 2).length === 1 ? (next.started[0] ?? next.untouched[0]) : undefined;
  const started = next.started.filter((p) => p !== single);
  const untouched = next.untouched.filter((p) => p !== single);
  const hasPlayed = playlists.some((p) => p.nb_comparisons > 0);
  const parts: Record<HomePart, () => ReactNode> = {
    split: () => split && splitOn && <Split duel={split} playlist={splitOn} />,
    loves: () => song && <Loves song={song} onPutAway={() => dismiss(song.kind, song.deezer_id)} />,
    day: () => today?.day_song && <DaySong song={today.day_song} />,
    group: () => today?.group && <LivingGroup group={today.group} />,
    friends: () => <FromFriends friends={friends ?? []} playlists={playlists} onPutAway={({ kind, deezer_id }) => dismiss(kind, deezer_id)} />,
    like: () => <SomethingNew playlists={playlists} untouched={untouched} found={toRank?.albums ?? []} friends={friends ?? []} onImport={() => openImport()} />,
    artist: () => <MoreFromArtist playlists={playlists} />,
    clearest: () => <Clearest />,
    // The mix is at the top of the page.
    mixes: () => null,
  };
  const ofTheWeek = playlists.find((p) => p.kind === "album" && p.deezer_id === weekly.album?.deezer_id && p.role !== "viewer");
  const isComplete = friends !== undefined && !isChoosing && !isFinding && !weekly.isPending;
  const [isLate, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), TOGETHER);
    return () => clearTimeout(timer);
  }, []);
  if (isComplete || isLate) {
    const wanted = (isComplete ? homeOrder : homeOrderSoFar)(
      {
        split: split && splitOn ? { isVoted: split.chosen !== null } : undefined,
        loves: song ? { isHeard: wasHeard(memory, song.track.track_id) } : undefined,
        day: today?.day_song ? { isHeard: wasHeard(memory, today.day_song.track.track_id) } : undefined,
        group: today?.group ?? undefined,
        friends: friends && friends.length > 0 ? { nb: friends.length } : undefined,
        // They ask for more, or must not repeat the others: after all the rest.
        artist: isComplete && hasPlayed ? {} : undefined,
        like: isComplete ? {} : undefined,
        clearest: isComplete && hasPlayed ? {} : undefined,
        idleDays: idleDaysOf(playlists),
        isWeekDone: ofTheWeek !== undefined && recordOf(ofTheWeek).record !== undefined,
      },
      // What comes late goes under what is already there.
      order,
    );
    if (wanted.join() !== order?.join()) setOrder(wanted);
  }
  useEffect(() => void (order && kept.setQueryData(["home-order", visit], order)), [kept, visit, order]);
  // What is under way comes first, unless it all just had its dose: then something else does.
  const isAllResting = started.every((p) => doses.isResting(p.playlist_id));
  const keep = started.length > 0 && <KeepRanking started={started} playlists={playlists} />;
  return (
    <div className="pt-4 lg:pt-0">
      {/* One piece of news at a time, the friends first, then the skins just won: the others wait. */}
      <div className="mb-4 empty:hidden">{news && <News news={news} onOpen={opened} />}</div>
      <HomeLead started={started} playlists={playlists} single={single} friends={activity} />
      {!isAllResting && keep}
      {order?.map((part) => <Suspense key={part}>{parts[part]()}</Suspense>)}
      {!isComplete && <ShelfSkeleton />}
      {isComplete && isAllResting && keep}
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div aria-label={t("Loading")} className="pt-4 lg:pt-0">
      <LeadSkeleton />
      <ShelfSkeleton />
    </div>
  );
}

function ShelfSkeleton() {
  return (
    <div className="mb-9 flex gap-5 overflow-hidden">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className={SHELF_ITEM}>
          <Skeleton className="aspect-square" />
          <Skeleton className="mt-3 h-4 w-2/3 rounded-full" />
        </div>
      ))}
    </div>
  );
}
