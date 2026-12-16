import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CheckIcon, UserPlusIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Navigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import { ErrorState, Skeleton } from "@/components/feedback";
import { BigMascot } from "@/components/mascot";
import { PersonRow } from "@/components/person-row";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { SearchField } from "@/components/ui/search-field";
import { api, type Person } from "@/lib/api";
import { plural } from "@/lib/format";
import { friendsQuery, peopleSearchQuery, relationIn, suggestionsQuery, useFriendsMutation, useMe } from "@/lib/queries";

const TYPING_PAUSE = 250;

export function FriendsPage() {
  const { data: me } = useMe();
  if (!me) return null;
  return me.is_guest ? <Navigate to="/" replace /> : <FriendLists />;
}

function FriendLists() {
  const { q, typed, type, searchNow } = useSearchText();
  const { data, error, refetch } = useQuery(friendsQuery);
  const { data: suggestions = [], isPending: suggesting } = useQuery(suggestionsQuery);
  const ask = useFriendsMutation(api.addFriend);
  const [toRemove, setToRemove] = useState<Person | null>(null);
  const onError = (e: Error) => toast.error(e.message);
  const accept = useFriendsMutation(api.acceptFriend);
  const remove = useFriendsMutation(api.removeFriend);
  const busy = ask.isPending || accept.isPending || remove.isPending;

  const askButton = (person: Person) => (
    <Button variant="secondary" size="sm" disabled={busy} onClick={() => ask.mutate(person.username, { onError })} aria-label={`Add ${person.username}`}>
      <UserPlusIcon /> Add
    </Button>
  );
  const acceptButton = (person: Person) => (
    <Button size="sm" disabled={busy} onClick={() => accept.mutate(person.user_id, { onError })} aria-label={`Accept ${person.username}`}>
      <CheckIcon /> Accept
    </Button>
  );

  return (
    <>
      <title>Friends · Choosy</title>
      <h1 className="pt-6 text-3xl sm:text-4xl">Friends</h1>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          searchNow();
        }}
        className="mt-6 mb-8"
      >
        <SearchField
          label="Find someone"
          placeholder="Find someone by name"
          value={typed}
          onChange={type}
          maxLength={50}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
          className="block max-w-xl"
        />
      </form>

      {q ? (
        <div className="max-w-xl">
          <FoundPeople q={q}>
            {(person) => {
              const relation = data && relationIn(data, person.user_id);
              if (relation === "none") return askButton(person);
              if (relation === "received") return acceptButton(person);
              return relation && <span className="text-sm text-muted-foreground">{relation === "friends" ? "Friend" : "Request sent"}</span>;
            }}
          </FoundPeople>
        </div>
      ) : error && !data ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data || suggesting ? (
        <div className="max-w-xl">
          <Loading />
        </div>
      ) : data.friends.length + data.received.length + data.sent.length + suggestions.length === 0 ? (
        <div className="flex min-h-[calc(100dvh-20rem)] flex-col items-center justify-center text-center">
          <BigMascot className="h-20 sm:h-28" />
          <h2 className="mt-8 text-3xl text-balance sm:text-4xl">Rank with your friends</h2>
          <p className="mt-3 max-w-md text-balance text-muted-foreground">
            See how much you agree on an album, the songs you both love, and those that divide you.
          </p>
        </div>
      ) : (
        <div className="flex max-w-xl flex-col gap-8">
          <People title="Requests" people={data.received}>
            {(person) => (
              <>
                {acceptButton(person)}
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
            {askButton}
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
    </>
  );
}

/** What is typed, and what is searched once the typing pauses: in the address, so that Back from a profile finds it again. */
function useSearchText() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const [typed, setTyped] = useState(q);
  const shown = useRef(q);
  const timer = useRef<number>(undefined);

  const search = (value: string) => {
    window.clearTimeout(timer.current);
    shown.current = value.trim();
    setParams(shown.current ? { q: shown.current } : {}, { replace: true, preventScrollReset: true });
  };
  const type = (value: string) => {
    setTyped(value);
    window.clearTimeout(timer.current);
    // Nothing to wait for once the field is empty.
    if (value.trim() === "") search("");
    else timer.current = window.setTimeout(() => search(value), TYPING_PAUSE);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // "Friends" in the side bar, from this very page, starts afresh.
  useEffect(() => {
    if (q === "" && shown.current !== "") {
      window.clearTimeout(timer.current);
      shown.current = "";
      setTyped("");
    }
  }, [q]);
  return { q, typed, type, searchNow: () => search(typed) };
}

/** Their name leads to their profile. Nothing is asked of anyone without its own button. */
function FoundPeople({ q, children }: { q: string; children: (person: Person) => ReactNode }) {
  const { data, error, refetch } = useQuery({ ...peopleSearchQuery(q), placeholderData: keepPreviousData });
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <Loading />;
  if (data.length === 0) return <p className="text-muted-foreground">Nobody has a name close to “{q}”.</p>;
  return (
    <ul aria-label="People found">
      {data.map((person) => (
        <PersonRow key={person.user_id} person={person}>
          {children(person)}
        </PersonRow>
      ))}
    </ul>
  );
}

function Loading() {
  return (
    <div className="space-y-2" aria-label="Loading">
      <Skeleton className="h-14" />
      <Skeleton className="h-14" />
    </div>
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
