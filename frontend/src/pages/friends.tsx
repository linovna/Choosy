import { useQuery } from "@tanstack/react-query";
import { CheckIcon, UserPlusIcon, UsersIcon, XIcon } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate } from "react-router";
import { toast } from "sonner";
import { Avatar, profilePath } from "@/components/avatar";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { api, type Person } from "@/lib/api";
import { plural } from "@/lib/format";
import { friendsQuery, suggestionsQuery, useFriendsMutation, useMe } from "@/lib/queries";

export function FriendsPage() {
  const { data: me } = useMe();
  if (!me) return null;
  return me.is_guest ? <Navigate to="/" replace /> : <FriendLists />;
}

function FriendLists() {
  const { data, error, refetch } = useQuery(friendsQuery);
  const { data: suggestions = [] } = useQuery(suggestionsQuery);
  const ask = useFriendsMutation(api.addFriend);
  const [toRemove, setToRemove] = useState<Person | null>(null);
  const onError = (e: Error) => toast.error(e.message);
  const accept = useFriendsMutation(api.acceptFriend);
  const remove = useFriendsMutation(api.removeFriend);
  const busy = ask.isPending || accept.isPending || remove.isPending;

  return (
    <div className="max-w-2xl">
      <title>Friends · Music Rankings</title>
      <h1 className="py-6 text-3xl sm:text-4xl">Friends</h1>
      <AddFriend />

      {error && !data ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <div className="mt-8 space-y-2" aria-label="Loading">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : data.friends.length + data.received.length + data.sent.length + suggestions.length === 0 ? (
        <EmptyState icon={<UsersIcon />} title="Rank with your friends" />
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
          <People title="People you may know" people={suggestions} detail={(s) => `${plural(s.mutual_friends.length, "friend")} in common`}>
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
        description="The playlists you already share stay shared."
        confirmLabel="Remove"
        busy={remove.isPending}
        error={remove.error?.message}
        onConfirm={() => toRemove && remove.mutate(toRemove.user_id, { onSuccess: () => setToRemove(null) })}
      />
    </div>
  );
}

function AddFriend() {
  const [username, setUsername] = useState("");
  const add = useFriendsMutation(api.addFriend);
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const name = username.trim();
    add.mutate(name, {
      onSuccess: ({ friends }) => {
        setUsername("");
        toast.success(friends.some((f) => f.username === name) ? `You and ${name} are friends` : `Request sent to ${name}`);
      },
    });
  };
  return (
    <form onSubmit={onSubmit} className="flex items-start gap-2">
      <Field
        label="Add a friend"
        name="friend"
        value={username}
        onChange={(e) => {
          setUsername(e.target.value);
          add.reset();
        }}
        placeholder="Username"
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
          <li key={person.user_id} className="flex items-center gap-3 rounded-xl py-2">
            <Link to={profilePath(person.username)} className="group flex min-w-0 flex-1 items-center gap-3">
              <Avatar name={person.username} className="size-10" />
              <span className="min-w-0">
                <span className="block truncate font-medium group-hover:underline">{person.username}</span>
                {detail && <span className="block truncate text-sm text-muted-foreground">{detail(person)}</span>}
              </span>
            </Link>
            {children(person)}
          </li>
        ))}
      </ul>
    </section>
  );
}
