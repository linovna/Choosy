import { useQuery } from "@tanstack/react-query";
import { ImageIcon, MaximizeIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Avatar } from "@/components/avatar";
import { ErrorState, Skeleton } from "@/components/feedback";
import { HowWord, TASTES_PATH } from "@/components/how-link";
import { NoOne } from "@/components/people";
import { StoryDialog } from "@/components/story-dialog";
import { TasteMapView } from "@/components/taste-map";
import { Button, buttonVariants } from "@/components/ui/button";
import { FullScreen } from "@/components/ui/full-screen";
import type { FriendOnMap, TasteMap, TastePlace } from "@choosy/shared/api";
import { exact, tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { profilePath } from "@choosy/shared/profile-path";
import { tasteMapQuery, useMe } from "@choosy/shared/queries";
import { rarityVerdict } from "@choosy/shared/rarity";
import { tasteStory } from "@choosy/shared/story";
import { alongLine, spread } from "@choosy/shared/taste-map";
import { useFullScreen } from "@/lib/use-full-screen";
import { useWideScreen } from "@/lib/wide-screen";

/** Everyone as a dot, the closer the more their tastes are alike: is mine in the crowd, or on its own? */
export function TasteMapPage() {
  const { data, error, refetch } = useQuery(tasteMapQuery);
  const full = useFullScreen();
  const isWide = useWideScreen();
  const { data: account } = useMe();
  const [making, setMaking] = useState(false);
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton data-fills className="min-h-56 flex-1 rounded-3xl" />;
  if (data.crowd.length === 0)
    return (
      <NoOne title={t("The map needs a crowd")}>
        {t("It opens once {needed} people have ranked something. There are {people} so far.", { needed: exact(data.people_needed), people: exact(data.nb_people) })}
      </NoOne>
    );
  const { me } = data;
  const title = me ? (show: (friend: FriendOnMap) => void) => <Rarity me={me} map={data} onFriend={show} /> : undefined;
  // A phone in full screen: the map needs the room.
  const titleAlone = me
    ? () => (
        <>
          <p className="font-display text-2xl font-extrabold">{rarityVerdict(me.rarity)}</p>
          <p className="mt-1 text-sm text-muted-foreground">{tn(data.nb_people, "Among {n} person", "Among {n} people", {}, exact)}</p>
        </>
      )
    : undefined;
  return (
    <div data-fills className="flex min-h-0 flex-1 flex-col gap-4">
      {!me && <NotPlaced />}
      <figure className="flex min-h-0 flex-1 flex-col">
        <TasteMapView
          map={data}
          title={title}
          corner={
            <div className="flex gap-2">
              {me && (
                <Button variant="secondary" size="icon" className="bg-elevated hover:bg-muted" aria-label={t("Make a story")} data-tip={t("Make a story")} onClick={() => setMaking(true)}>
                  <ImageIcon />
                </Button>
              )}
              <Button variant="light" onClick={full.open}>
                <MaximizeIcon aria-hidden /> {t("Full screen")}
              </Button>
            </div>
          }
        />
        <figcaption className="mt-3 text-center text-sm text-muted-foreground">
          {t("Come closer: each dot is someone. The closer two dots, <how>the closer their tastes</how>.", {
            how: (words) => <HowWord to={`${TASTES_PATH}#map`}>{words}</HowWord>,
          })}
        </figcaption>
      </figure>
      {me && account && (
        <StoryDialog
          open={making}
          onOpenChange={setMaking}
          url={window.location.origin}
          stories={[tasteStory({ me: account, rarity: me.rarity })]}
        />
      )}
      <FullScreen open={full.isOpen} onClose={full.close} title={t("Taste map")}>
        <TasteMapView
          full
          map={data}
          title={isWide ? title : titleAlone}
          corner={
            <Button variant="secondary" size="icon" className="bg-elevated hover:bg-muted" aria-label={t("Leave the full screen")} onClick={full.close}>
              <XIcon />
            </Button>
          }
        />
      </FullScreen>
    </div>
  );
}

interface RarityProps {
  me: TastePlace;
  map: TasteMap;
  /** Pressed on the line, a friend shows on the map. */
  onFriend: (friend: FriendOnMap) => void;
}

/** My taste in words, then on a line from mainstream to niche, among those of my friends. */
function Rarity({ me, map, onFriend }: RarityProps) {
  const { friends, mine } = onLine(me, map.friends);
  return (
    <section aria-label={t("How rare my taste is")} className="flex flex-col gap-x-12 gap-y-5 sm:flex-row sm:justify-between">
      <div className="shrink-0">
        <h2 className="max-w-md text-2xl text-balance sm:text-3xl">{rarityVerdict(me.rarity)}</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          {me.is_sure ? tn(map.nb_people, "Among {n} person.", "Among {n} people.", {}, exact) : tn(map.nb_people, "An early guess, among {n} person.", "An early guess, among {n} people.", {}, exact)}
        </p>
      </div>
      {/* Side by side, the line is level with the title, and the words of its ends with the sentence. */}
      <div className="sm:w-68">
        <div className="relative isolate mx-4 my-[0.9375rem] h-1.5 rounded-full bg-elevated">
          <span className="absolute inset-y-0 -inset-x-4 -z-10 rounded-full bg-elevated" aria-hidden />
          <ul aria-label={t("Your friends, from mainstream to niche")}>
            {friends.map(({ friend, left }) => (
              <li key={friend.user_id} style={{ left }} className="absolute top-1/2 -translate-1/2 hover:z-10">
                <Link
                  to={profilePath(friend)}
                  aria-label={friend.username}
                  data-tip={friend.username}
                  onClick={(event) => {
                    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                    event.preventDefault();
                    onFriend(friend);
                  }}
                  className="pointer-events-auto block rounded-full ring-2 ring-page transition-transform hover:scale-125"
                >
                  <Avatar person={friend} className="size-6" />
                </Link>
              </li>
            ))}
          </ul>
          <Me left={mine} />
        </div>
        <p className="flex justify-between pt-1 text-sm leading-6 text-muted-foreground" aria-hidden>
          <span>{t("Mainstream")}</span>
          <span>{t("Niche")}</span>
        </p>
      </div>
    </section>
  );
}

/** Where each one goes on the line. Those who are alike overlap, as in a crowd, but nobody is hidden. */
function onLine(me: TastePlace, friends: FriendOnMap[]) {
  const room = Math.min(0.03, 0.8 / (friends.length + 3));
  const all = [
    ...friends.map((friend) => ({ friend, at: alongLine(friend.rarity), room })),
    // My picture is larger.
    { friend: null, at: alongLine(me.rarity), room: 3 * room },
  ].sort((a, b) => a.at - b.at);
  const placed = spread(all).map((at, i) => ({ friend: all[i]!.friend, left: `${100 * at}%` }));
  return {
    friends: placed.flatMap(({ friend, left }) => (friend ? [{ friend, left }] : [])),
    mine: placed.find(({ friend }) => !friend)!.left,
  };
}

/** As on the map. */
function Me({ left }: { left: string }) {
  const { data: me } = useMe();
  return (
    me && (
      <span role="img" aria-label={t("You")} style={{ left }} className="pointer-events-none absolute top-1/2 z-20 -translate-1/2">
        <Avatar person={me} className="size-8 ring-3 ring-foreground" />
      </span>
    )
  );
}

function NotPlaced() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="text-muted-foreground">{t("Rank an album or two to find your place among them.")}</p>
      <Link to="/music" className={buttonVariants({ variant: "secondary" })}>{t("Your music")}</Link>
    </div>
  );
}
