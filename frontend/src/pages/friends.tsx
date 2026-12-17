import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowLeftIcon, CheckIcon, UserPlusIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import { Avatar, profilePath } from "@/components/avatar";
import { ErrorState, Skeleton } from "@/components/feedback";
import { BigMascot } from "@/components/mascot";
import { PersonRow, previewInstead } from "@/components/person-row";
import { ProfileHeader, ProfileSections, ProfileSkeleton } from "@/components/profile";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { SearchField } from "@/components/ui/search-field";
import { api, type Person } from "@/lib/api";
import { cn } from "@/lib/cn";
import { percent, plural } from "@/lib/format";
import { friendsQuery, peopleSearchQuery, profileQuery, relationIn, similarPeopleQuery, suggestionsQuery, useFriendsMutation, useMe } from "@/lib/queries";
import { useWideScreen } from "@/lib/wide-screen";

const TYPING_PAUSE = 250;

export function FriendsPage() {
  const { data: me } = useMe();
  if (!me) return null;
  return me.is_guest ? <Navigate to="/" replace /> : <Friends />;
}

/** On a large screen, a list on the left and someone, or suggestions, on the right. On a small one, one below the other. */
function Friends() {
  const { q, typed, type, searchNow, chosen, choose } = useAddress();
  const wide = useWideScreen();
  const { data, error, refetch } = useQuery(friendsQuery);
  const found = useQuery({ ...peopleSearchQuery(q), enabled: q !== "", placeholderData: keepPreviousData });
  const { data: similar = [], isPending: comparing } = useQuery(similarPeopleQuery);
  const { data: mutual = [], isPending: suggesting } = useQuery(suggestionsQuery);
  const [toRemove, setToRemove] = useState<Person | null>(null);
  const onError = (e: Error) => toast.error(e.message);
  const ask = useFriendsMutation(api.addFriend);
  const accept = useFriendsMutation(api.acceptFriend);
  const remove = useFriendsMutation(api.removeFriend);
  const busy = ask.isPending || accept.isPending || remove.isPending;

  const waiting = !data || comparing || suggesting;
  const suggested = similar.length + mutual.length > 0;
  const listed = data && [...data.received, ...data.friends, ...data.sent];
  const nobody = !q && !waiting && !suggested && listed?.length === 0;
  // Never an empty side: the closest name, or the first of the list when there is no one to suggest.
  const person = chosen ?? (q ? found.data?.[0]?.username : !waiting && !suggested ? listed?.[0]?.username : undefined);

  const rowOf = (p: Person) => ({ person: p, onPreview: () => choose(p.username), current: wide && p.username === person });
  const askButton = (p: Person) => (
    <Button variant="secondary" size="sm" disabled={busy} onClick={() => ask.mutate(p.username, { onError })} aria-label={`Add ${p.username}`}>
      <UserPlusIcon /> Add
    </Button>
  );
  const acceptButton = (p: Person) => (
    <Button size="sm" disabled={busy} onClick={() => accept.mutate(p.user_id, { onError })} aria-label={`Accept ${p.username}`}>
      <CheckIcon /> Accept
    </Button>
  );

  const suggestions = suggested && (
    <div className="flex flex-col gap-10">
      <Suggestions title="Same taste as you" people={similar} detail={(p) => `${percent(p.agreement)} agreement`} onPreview={choose}>
        {askButton}
      </Suggestions>
      <Suggestions title="Friends of your friends" people={mutual} detail={(p) => `${plural(p.nb_mutual_friends, "friend")} in common`} onPreview={choose}>
        {askButton}
      </Suggestions>
    </div>
  );

  return (
    <>
      <title>Friends · Choosy</title>
      <h1 className="pt-6 text-3xl sm:text-4xl">Friends</h1>
      <div className="mt-6 xl:grid xl:grid-cols-[20rem_minmax(0,1fr)] xl:items-start xl:gap-12">
        {/* Its own scroll: whoever is chosen at the bottom of a long list shows without going back up. */}
        <div className="flex flex-col gap-6 xl:sticky xl:top-8 xl:max-h-[calc(100dvh-4rem)]">
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              searchNow();
            }}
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
              className="block"
            />
          </form>
          <div className="flex min-h-0 flex-col gap-8 xl:-mx-3 xl:overflow-y-auto xl:px-3 xl:pb-4">
            {q ? (
              found.error && !found.data ? (
                <ErrorState error={found.error} onRetry={() => void found.refetch()} />
              ) : !found.data ? (
                <Loading />
              ) : found.data.length === 0 ? (
                <p className="text-muted-foreground">Nobody has a name close to “{q}”.</p>
              ) : (
                <ul aria-label="People found">
                  {found.data.map((p) => {
                    const relation = data && relationIn(data, p.user_id);
                    return (
                      <PersonRow key={p.user_id} {...rowOf(p)}>
                        {relation === "none" ? (
                          askButton(p)
                        ) : relation === "received" ? (
                          acceptButton(p)
                        ) : (
                          relation && <span className="text-sm text-muted-foreground">{relation === "friends" ? "Friend" : "Request sent"}</span>
                        )}
                      </PersonRow>
                    );
                  })}
                </ul>
              )
            ) : error && !data ? (
              <ErrorState error={error} onRetry={() => void refetch()} />
            ) : !data ? (
              <Loading />
            ) : (
              <>
                <People title="Requests" people={data.received} rowOf={rowOf}>
                  {(p) => (
                    <>
                      {acceptButton(p)}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        disabled={busy}
                        onClick={() => remove.mutate(p.user_id, { onError })}
                        aria-label={`Decline ${p.username}`}
                      >
                        <XIcon />
                      </Button>
                    </>
                  )}
                </People>
                <People title="Your friends" people={data.friends} rowOf={rowOf}>
                  {(p) => (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => {
                        remove.reset();
                        setToRemove(p);
                      }}
                      aria-label={`Remove ${p.username}`}
                    >
                      <XIcon />
                    </Button>
                  )}
                </People>
                <People title="Waiting for an answer" people={data.sent} rowOf={rowOf}>
                  {(p) => (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => remove.mutate(p.user_id, { onError })}
                      aria-label={`Cancel the request to ${p.username}`}
                    >
                      Cancel
                    </Button>
                  )}
                </People>
              </>
            )}
          </div>
        </div>

        <div className={cn("min-w-0 max-xl:mt-10", nobody && "xl:col-span-2")}>
          {wide && person !== undefined ? (
            <>
              {chosen !== null && !q && suggested && (
                <Button variant="ghost" size="sm" onClick={() => choose(null)} className="mb-4 -ml-3">
                  <ArrowLeftIcon /> Suggestions
                </Button>
              )}
              <Preview key={person} username={person} />
            </>
          ) : q && (!wide || !found.data) ? null : waiting ? (
            !error && wide && <SuggestionsLoading />
          ) : (
            suggestions || (nobody && <Invitation />)
          )}
        </div>
      </div>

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

/**
 * What is searched once the typing pauses, and the person chosen in a list: in the address, so that Back finds them again.
 */
function useAddress() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const [typed, setTyped] = useState(q);
  const chosen = params.get("u");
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
  /** Back returns to what was shown before choosing anyone, not through each person looked at. */
  const choose = (username: string | null) =>
    setParams({ ...(q && { q }), ...(username !== null && { u: username }) }, { replace: chosen !== null, preventScrollReset: true });
  return { q, typed, type, searchNow: () => search(typed), chosen, choose };
}

function Preview({ username }: { username: string }) {
  const { data: profile, error, refetch } = useQuery(profileQuery(username));
  if (error && !profile) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!profile) return <ProfileSkeleton />;
  return (
    <section aria-label={`Preview of ${profile.user.username}`}>
      <ProfileHeader profile={profile} preview />
      {!profile.hidden && <ProfileSections profile={profile} preview />}
    </section>
  );
}

/** Nobody yet, and nobody to suggest. */
function Invitation() {
  return (
    <div className="flex min-h-[calc(100dvh-20rem)] flex-col items-center justify-center text-center">
      <BigMascot className="h-20 sm:h-28" />
      <h2 className="mt-8 text-3xl text-balance sm:text-4xl">Rank with your friends</h2>
      <p className="mt-3 max-w-md text-balance text-muted-foreground">
        See how much you agree on an album, the songs you both love, and those that divide you.
      </p>
    </div>
  );
}

const CARDS = "grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] sm:gap-4";

interface SuggestionsProps<T extends Person> {
  title: string;
  people: T[];
  /** Why this person. */
  detail: (person: T) => string;
  onPreview: (username: string) => void;
  children: (person: T) => ReactNode;
}

/** Cards, with room for the faces. */
function Suggestions<T extends Person>({ title, people, detail, onPreview, children }: SuggestionsProps<T>) {
  if (people.length === 0) return null;
  return (
    <section aria-label={title}>
      <h2 className="mb-4 text-2xl">{title}</h2>
      <ul className={CARDS}>
        {people.map((person) => (
          <li key={person.user_id} className="relative flex min-w-0 flex-col items-center rounded-3xl bg-card px-3 py-5 text-center transition-colors hover:bg-elevated">
            <Avatar person={person} className="size-20 sm:size-24" />
            <Link
              to={profilePath(person.username)}
              onClick={previewInstead(() => onPreview(person.username))}
              title={person.username}
              className="mt-4 block w-full truncate font-semibold after:absolute after:inset-0 after:rounded-3xl"
            >
              {person.username}
            </Link>
            <p className="mb-4 w-full truncate text-sm text-muted-foreground">{detail(person)}</p>
            <div className="relative z-10 mt-auto">{children(person)}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SuggestionsLoading() {
  return (
    <div className={CARDS} aria-label="Loading">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-56 rounded-3xl" />
      ))}
    </div>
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

interface PeopleProps {
  title: string;
  people: Person[];
  rowOf: (person: Person) => { person: Person; onPreview: () => void; current: boolean };
  children: (person: Person) => ReactNode;
}

function People({ title, people, rowOf, children }: PeopleProps) {
  if (people.length === 0) return null;
  return (
    <section aria-label={title}>
      <h2 className="mb-2 text-xl">{title}</h2>
      <ul>
        {people.map((person) => (
          <PersonRow key={person.user_id} {...rowOf(person)}>
            {children(person)}
          </PersonRow>
        ))}
      </ul>
    </section>
  );
}
