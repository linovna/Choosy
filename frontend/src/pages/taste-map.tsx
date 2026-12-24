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
import { exact, percent } from "@choosy/shared/format";
import { profilePath } from "@/lib/profile-path";
import { tasteMapQuery, useMe } from "@choosy/shared/queries";
import { tasteStory } from "@/lib/story";
import { alongLine, rarityVerdict, spread } from "@/lib/taste-map";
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
      <NoOne title="The map needs a crowd">
        It opens once {exact(data.people_needed)} people have ranked something. There are {exact(data.nb_people)} so far.
      </NoOne>
    );
  const { me } = data;
  const title = me ? (show: (friend: FriendOnMap) => void) => <Rarity me={me} map={data} onFriend={show} /> : undefined;
  // A phone in full screen: the map needs the room.
  const titleAlone = me
    ? () => (
        <>
          <p className="font-display text-2xl font-extrabold">{rarityVerdict(me.rarity)}</p>
          <p className="mt-1 text-sm text-muted-foreground">{comparedTo(me.rarity)} of {exact(data.nb_people)} people</p>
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
                <Button variant="secondary" size="icon" className="bg-elevated hover:bg-muted" aria-label="Make a story" data-tip="Make a story" onClick={() => setMaking(true)}>
                  <ImageIcon />
                </Button>
              )}
              <Button variant="light" onClick={full.open}>
                <MaximizeIcon aria-hidden /> Full screen
              </Button>
            </div>
          }
        />
        <figcaption className="mt-3 text-center text-sm text-muted-foreground">
          Come closer: each dot is someone. The closer two dots, <HowWord to={`${TASTES_PATH}#map`}>the closer their tastes</HowWord>.
        </figcaption>
      </figure>
      {me && account && (
        <StoryDialog
          open={making}
          onOpenChange={setMaking}
          url={window.location.origin}
          stories={[tasteStory({ me: account, rarity: me.rarity, sentence: `${comparedTo(me.rarity)} of people` })]}
        />
      )}
      <FullScreen open={full.isOpen} onClose={full.close} title="Taste map">
        <TasteMapView
          full
          map={data}
          title={isWide ? title : titleAlone}
          corner={
            <Button variant="secondary" size="icon" className="bg-elevated hover:bg-muted" aria-label="Leave the full screen" onClick={full.close}>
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
    <section aria-label="How rare my taste is" className="flex flex-col gap-x-12 gap-y-5 sm:flex-row sm:justify-between">
      <div className="shrink-0">
        <h2 className="text-2xl sm:text-3xl">{rarityVerdict(me.rarity)}</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          {!me.is_sure && "An early guess. "}
          {comparedTo(me.rarity)} of {exact(map.nb_people)} people.
        </p>
      </div>
      {/* Side by side, the line is level with the title, and the words of its ends with the sentence. */}
      <div className="sm:w-68">
        <div className="relative isolate mx-4 my-[0.9375rem] h-1.5 rounded-full bg-elevated">
          <span className="absolute inset-y-0 -inset-x-4 -z-10 rounded-full bg-elevated" aria-hidden />
          <ul aria-label="Your friends, from mainstream to niche">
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
          <span>Mainstream</span>
          <span>Niche</span>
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
      <span role="img" aria-label="You" style={{ left }} className="pointer-events-none absolute top-1/2 z-20 -translate-1/2">
        <Avatar person={me} className="size-8 ring-3 ring-foreground" />
      </span>
    )
  );
}

/** Never "than 0%" nor "than 100%", at either end. */
function comparedTo(rarity: number): string {
  const others = rarity >= 0.5 ? rarity : 1 - rarity;
  return `${rarity >= 0.5 ? "Rarer" : "More common"} than ${percent(Math.min(0.99, others))}`;
}

function NotPlaced() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="text-muted-foreground">Rank an album or two to find your place among them.</p>
      <Link to="/music" className={buttonVariants({ variant: "secondary" })}>Your music</Link>
    </div>
  );
}
