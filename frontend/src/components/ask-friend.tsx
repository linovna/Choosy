import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { Cover } from "@/components/cover";
import { Button, buttonVariants } from "@/components/ui/button";
import { api, type Person, type Playlist } from "@choosy/shared/api";
import { albumToAsk } from "@choosy/shared/friends";
import { invitePath } from "@/lib/invites";
import { friendRankingsQuery, friendsQuery, inviteLinkQuery, playlistsQuery, profilePlaylistsQuery, useAsks, useAsksMutation } from "@choosy/shared/queries";

/** Asks a friend to rank a music of mine. Pressed again, it takes it back. */
function AskToRank({ friend, playlist: { playlist_id, title } }: { friend: Person; playlist: Playlist }) {
  const onError = (error: Error) => toast.error(error.message);
  const asks = useAsks();
  const ask = useAsksMutation((userId: number) => api.askToRank(playlist_id, userId));
  const takeBack = useAsksMutation((userId: number) => api.takeBackAsk(playlist_id, userId));
  const wasAsked = asks?.sent.some((a) => a.playlist_id === playlist_id && a.user_id === friend.user_id) ?? false;
  // The button shows at once what was asked.
  const isAsked = ask.isPending || (wasAsked && !takeBack.isPending);
  return (
    <Button
      variant={isAsked ? "ghost" : "secondary"}
      size="sm"
      disabled={!asks}
      aria-label={isAsked ? `Take back what you asked ${friend.username}` : `Ask ${friend.username} to rank ${title}`}
      data-tip={isAsked ? "Take it back" : undefined}
      className="w-18 shrink-0"
      onClick={() => {
        if (ask.isPending || takeBack.isPending) return;
        if (isAsked) takeBack.mutate(friend.user_id, { onError });
        else ask.mutate(friend.user_id, { onError });
      }}
    >
      {isAsked ? "Asked" : "Ask"}
    </Button>
  );
}

/** My friends, to ask them to rank a music of mine. Those who already rank it are last: there is only to look at theirs. */
export function AskFriends({ playlist, onLeave }: { playlist: Playlist; /** One of them was opened. */ onLeave: () => void }) {
  const { data: friends } = useQuery(friendsQuery);
  const { data: link } = useQuery(inviteLinkQuery(playlist.playlist_id, true));
  const { data: rankings } = useQuery(friendRankingsQuery(playlist.kind, playlist.deezer_id));
  if (!friends?.friends.length || !link || !rankings) return null;
  const pathTo = (friend: Person) => {
    const theirs = rankings.find((r) => r.user_id === friend.user_id);
    if (theirs) return `/playlists/${theirs.playlist_id}`;
    return link.answers.some((p) => p.user_id === friend.user_id) ? `${invitePath(link.token)}?with=${friend.user_id}` : undefined;
  };
  const people = friends.friends.map((friend) => ({ friend, to: pathTo(friend) })).toSorted((a, b) => Number(!!a.to) - Number(!!b.to));
  return (
    <section aria-label="Ask a friend">
      <h3 className="font-sans text-sm font-semibold tracking-normal">Ask a friend</h3>
      {/* The last one is cut: it says that the list goes on. */}
      <ul className="-mx-3 mt-1 max-h-60 overflow-y-auto px-3">
        {people.map(({ friend, to }) => (
          <li key={friend.user_id} className="flex items-center gap-3 py-1.5">
            <Avatar person={friend} />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{friend.username}</span>
            {to ? (
              <Link to={to} onClick={onLeave} aria-label={`See how ${friend.username} ranks it`} className={buttonVariants({ variant: "ghost", size: "sm", className: "w-18" })}>
                See
              </Link>
            ) : (
              <AskToRank friend={friend} playlist={playlist} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** On the profile of a friend: what I ranked best and they do not rank. */
export function AskThem({ person }: { person: Person }) {
  const { data: mine } = useQuery(playlistsQuery);
  const { data: theirs } = useQuery(profilePlaylistsQuery(person.code, "album"));
  const asks = useAsks();
  const album = mine && theirs && asks && albumToAsk(person, theirs, mine, asks.sent);
  if (!album) return null;
  return (
    <section aria-label="Ask them" className="flex items-center gap-4 rounded-3xl bg-card p-4">
      <Cover src={album.picture_med} className="size-14 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">Would {person.username} agree?</p>
        <p className="truncate text-sm text-muted-foreground">You ranked {album.title}</p>
      </div>
      <AskToRank friend={person} playlist={album} />
    </section>
  );
}
