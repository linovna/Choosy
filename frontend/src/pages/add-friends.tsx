import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CheckIcon, UserPlusIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";
import { Avatar, profilePath } from "@/components/avatar";
import { ErrorState, Skeleton } from "@/components/feedback";
import { LIST_AND_PROFILE, LIST_SIDE, NoOne, PeopleLoading, ProfilePreview } from "@/components/people";
import { PersonRow } from "@/components/person-row";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { api, type Person } from "@/lib/api";
import { percent, plural } from "@/lib/format";
import { friendsQuery, peopleSearchQuery, relationIn, similarPeopleQuery, suggestionsQuery, useFriendsMutation } from "@/lib/queries";
import { useWideScreen } from "@/lib/wide-screen";

const TYPING_PAUSE = 250;

/** The search, then the people found, or the requests and the suggestions. */
export function AddFriends() {
  const { q, typed, type, searchNow, chosen, choose } = useAddress();
  return (
    <>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          searchNow();
        }}
        className="mb-8 xl:w-80"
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
      {q ? <FoundPeople q={q} chosen={chosen} choose={choose} /> : <PeopleToMeet />}
    </>
  );
}

/** Nothing is asked of anyone without its own button. */
function useFriendButtons() {
  const onError = (e: Error) => toast.error(e.message);
  const ask = useFriendsMutation(api.addFriend);
  const accept = useFriendsMutation(api.acceptFriend);
  const decline = useFriendsMutation(api.removeFriend);
  const busy = ask.isPending || accept.isPending || decline.isPending;
  return {
    askButton: (p: Person) => (
      <Button variant="secondary" size="sm" disabled={busy} onClick={() => ask.mutate(p.username, { onError })} aria-label={`Add ${p.username}`}>
        <UserPlusIcon /> Add
      </Button>
    ),
    acceptButton: (p: Person) => (
      <Button size="sm" disabled={busy} onClick={() => accept.mutate(p.user_id, { onError })} aria-label={`Accept ${p.username}`}>
        <CheckIcon /> Accept
      </Button>
    ),
    declineButton: (p: Person) => (
      <Button variant="ghost" size="icon-sm" disabled={busy} onClick={() => decline.mutate(p.user_id, { onError })} aria-label={`Decline ${p.username}`}>
        <XIcon />
      </Button>
    ),
  };
}

function FoundPeople({ q, chosen, choose }: { q: string; chosen: string | null; choose: (username: string) => void }) {
  const { data, error, refetch } = useQuery({ ...peopleSearchQuery(q), placeholderData: keepPreviousData });
  const { data: lists } = useQuery(friendsQuery);
  const { askButton, acceptButton } = useFriendButtons();
  const wide = useWideScreen();
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <PeopleLoading />;
  // The closest name, until another is chosen.
  const shown = data.find((p) => p.username === chosen) ?? data[0];
  if (!shown) return <p className="text-muted-foreground">Nobody has a name close to “{q}”.</p>;
  return (
    <div className={LIST_AND_PROFILE}>
      <ul aria-label="People found" className={LIST_SIDE}>
        {data.map((p) => {
          const relation = lists && relationIn(lists, p.user_id);
          return (
            <PersonRow key={p.user_id} person={p} onPreview={() => choose(p.username)} current={wide && p === shown}>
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
      {wide && (
        // Level with the search field, which only takes the width of the list.
        <div className="-mt-18 min-w-0">
          <ProfilePreview key={shown.user_id} username={shown.username} />
        </div>
      )}
    </div>
  );
}

function PeopleToMeet() {
  const { data, error, refetch } = useQuery(friendsQuery);
  const { data: mutual = [], isPending: suggesting } = useQuery(suggestionsQuery);
  const { data: similar = [], isPending: comparing } = useQuery(similarPeopleQuery);
  const { askButton, acceptButton, declineButton } = useFriendButtons();
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data || suggesting || comparing) return <CardsLoading />;
  if (data.received.length + data.sent.length + mutual.length + similar.length === 0)
    return <NoOne title="Nobody to suggest yet">Rank a few albums to meet people with the same taste, or find someone by name.</NoOne>;
  return (
    <div className="flex flex-col gap-10">
      <Cards title="Requests" people={data.received} detail={() => "Wants to be your friend"}>
        {(p) => (
          <>
            {acceptButton(p)}
            {declineButton(p)}
          </>
        )}
      </Cards>
      <Cards title="Friends of your friends" people={mutual} detail={(p) => `${plural(p.nb_mutual_friends, "friend")} in common`}>
        {askButton}
      </Cards>
      <Cards title="Same taste as you" people={similar} detail={(p) => (p.compatibility === null ? "Loves the same kind of music" : `${percent(p.compatibility)} compatible`)}>
        {askButton}
      </Cards>
      {/* Taking a request back is rare: their profile does it. */}
      <Cards title="Waiting for an answer" people={data.sent} detail={() => "Request sent"} />
    </div>
  );
}

const CARDS = "grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] sm:gap-4";

interface CardsProps<T extends Person> {
  title: string;
  people: T[];
  /** Why this person is here. */
  detail: (person: T) => string;
  children?: (person: T) => ReactNode;
}

/** With room for the faces. A card leads to the profile. */
function Cards<T extends Person>({ title, people, detail, children }: CardsProps<T>) {
  if (people.length === 0) return null;
  return (
    <section aria-label={title}>
      <h2 className="mb-4 text-2xl">{title}</h2>
      <ul className={CARDS}>
        {people.map((person) => (
          <li key={person.user_id} className="relative flex min-w-0 flex-col items-center rounded-3xl bg-card px-3 py-5 text-center transition-colors hover:bg-elevated">
            <Avatar person={person} className="size-20 sm:size-24" />
            <Link to={profilePath(person.username)} data-tip={person.username} className="mt-4 block w-full truncate font-semibold after:absolute after:inset-0 after:rounded-3xl">
              {person.username}
            </Link>
            <p className="w-full truncate text-sm text-muted-foreground">{detail(person)}</p>
            {children && <div className="relative z-10 mt-4 flex items-center gap-1">{children(person)}</div>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function CardsLoading() {
  return (
    <div className={CARDS} aria-label="Loading">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-56 rounded-3xl" />
      ))}
    </div>
  );
}

/**
 * What is searched once the typing pauses, and the person chosen in the list: in the address, so that Back finds them again.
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
  // "Add friends" in the tabs, from this very page, starts afresh.
  useEffect(() => {
    if (q === "" && shown.current !== "") {
      window.clearTimeout(timer.current);
      shown.current = "";
      setTyped("");
    }
  }, [q]);
  const choose = (username: string) => setParams({ q, u: username }, { replace: true, preventScrollReset: true });
  return { q, typed, type, searchNow: () => search(typed), chosen, choose };
}
