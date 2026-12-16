import { useQuery } from "@tanstack/react-query";
import { CheckIcon, UserPlusIcon, XIcon } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Navigate } from "react-router";
import { toast } from "sonner";
import { ErrorState, Skeleton } from "@/components/feedback";
import { BigMascot } from "@/components/mascot";
import { PersonRow } from "@/components/person-row";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { api, type Person } from "@/lib/api";
import { cn } from "@/lib/cn";
import { plural } from "@/lib/format";
import { friendsQuery, suggestionsQuery, useFriendsMutation, useMe } from "@/lib/queries";

export function FriendsPage() {
  const { data: me } = useMe();
  if (!me) return null;
  return me.is_guest ? <Navigate to="/" replace /> : <FriendLists />;
}

function FriendLists() {
  const { data, error, refetch } = useQuery(friendsQuery);
  const { data: suggestions = [], isPending: suggesting } = useQuery(suggestionsQuery);
  const ask = useFriendsMutation(api.addFriend);
  const [toRemove, setToRemove] = useState<Person | null>(null);
  const onError = (e: Error) => toast.error(e.message);
  const accept = useFriendsMutation(api.acceptFriend);
  const remove = useFriendsMutation(api.removeFriend);
  const loading = !error && (!data || suggesting);
  const alone = !loading && data !== undefined && data.friends.length + data.received.length + data.sent.length + suggestions.length === 0;
  const busy = ask.isPending || accept.isPending || remove.isPending;

  return (
    <div className={cn(!alone && "max-w-2xl")}>
      <title>Friends · Choosy</title>
      <h1 className="py-6 text-3xl sm:text-4xl">Friends</h1>
      {/* Nobody yet: adding someone is all there is to do, in the middle of the page. */}
      <div className={cn(alone && "flex min-h-[calc(100dvh-16rem)] flex-col items-center justify-center pb-8")}>
        {alone && (
          <div className="mb-8 flex flex-col items-center text-center">
            <BigMascot className="h-20 sm:h-28" />
            <h2 className="mt-8 text-3xl text-balance sm:text-4xl">Rank with your friends</h2>
            <p className="mt-3 max-w-md text-balance text-muted-foreground">
              See how much you agree on an album, the songs you both love, and those that divide you.
            </p>
          </div>
        )}
        {!loading && <AddFriend className={cn(alone && "w-full max-w-sm")} />}
      </div>

      {alone ? null : error && !data ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : loading || !data ? (
        <div className="space-y-2" aria-label="Loading">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : (
        <div className="mt-8 flex flex-col gap-8">
          <People title="Requests" people={data.received}>
            {(person) => (
              <>
                <Button size="sm" disabled={busy} onClick={() => accept.mutate(person.user_id, { onError })} aria-label={`Accept ${person.username}`}>
                  <CheckIcon /> Accept
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={busy}
                  onClick={() => remove.mutate(person.user_id, { onError })}
                  aria-label={`Decline ${person.username}`}
                >
                  <XIcon />
                </Button>
              </>
            )}
          </People>
          <People title="People you may know" people={suggestions} detail={(s) => `${plural(s.nb_mutual_friends, "friend")} in common`}>
            {(person) => (
              <Button
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => ask.mutate(person.username, { onError })}
                aria-label={`Add ${person.username}`}
              >
                <UserPlusIcon /> Add
              </Button>
            )}
          </People>
          <People title="Your friends" people={data.friends}>
            {(person) => (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => {
                  remove.reset();
                  setToRemove(person);
                }}
                aria-label={`Remove ${person.username}`}
              >
                <XIcon />
              </Button>
            )}
          </People>
          <People title="Waiting for an answer" people={data.sent}>
            {(person) => (
              <Button
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => remove.mutate(person.user_id, { onError })}
                aria-label={`Cancel the request to ${person.username}`}
              >
                Cancel
              </Button>
            )}
          </People>
        </div>
      )}

      <ConfirmDialog
        open={toRemove !== null}
        onOpenChange={(open) => !open && setToRemove(null)}
        title={`Remove ${toRemove?.username ?? "this friend"}?`}
        description="The rankings you already share stay shared."
        confirmLabel="Remove"
        busy={remove.isPending}
        error={remove.error?.message}
        onConfirm={() => toRemove && remove.mutate(toRemove.user_id, { onSuccess: () => setToRemove(null) })}
      />
    </div>
  );
}

function AddFriend({ className }: { className?: string }) {
  const [username, setUsername] = useState("");
  const add = useFriendsMutation(api.addFriend);
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const name = username.trim();
    add.mutate(name, {
      onSuccess: ({ friends }) => {
        setUsername("");
        // Found whatever its case.
        const friend = friends.find((f) => f.username.toLowerCase() === name.toLowerCase());
        toast.success(friend ? `You and ${friend.username} are friends` : `Request sent to ${name}`);
      },
    });
  };
  return (
    <form onSubmit={onSubmit} className={cn("flex items-start gap-2", className)}>
      <Field
        label="Add a friend"
        name="friend"
        value={username}
        onChange={(e) => {
          setUsername(e.target.value);
          add.reset();
        }}
        placeholder="Name"
        error={add.error?.message}
        maxLength={50}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        required
        className="flex-1 sm:max-w-xs"
      />
      {/* Level with the input, under the label. */}
      <Button type="submit" busy={add.isPending} disabled={!username.trim()} className="mt-7">
        Add
      </Button>
    </form>
  );
}

interface PeopleProps<T extends Person> {
  title: string;
  people: T[];
  detail?: (person: T) => string;
  children: (person: T) => ReactNode;
}

function People<T extends Person>({ title, people, detail, children }: PeopleProps<T>) {
  if (people.length === 0) return null;
  return (
    <section aria-label={title}>
      <h2 className="mb-2 text-xl">{title}</h2>
      <ul>
        {people.map((person) => (
          <PersonRow key={person.user_id} person={person} detail={detail?.(person)}>
            {children(person)}
          </PersonRow>
        ))}
      </ul>
    </section>
  );
}
