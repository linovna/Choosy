import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CheckIcon, UserPlusIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { Challenge } from "@/components/challenge";
import { ErrorState } from "@/components/feedback";
import { NewAsk } from "@/components/new-answers";
import { NoOne, PEOPLE_AND_PREVIEW, PeopleLoading, PersonCard, PersonCards, PersonPreview } from "@/components/people";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { api, type Person, type SimilarPerson, type Suggestion } from "@choosy/shared/api";
import { percent, plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { friendsQuery, peopleSearchQuery, relationIn, similarPeopleQuery, suggestionsQuery, useAsks, useFriendsMutation } from "@choosy/shared/queries";
import { useDismiss } from "@/lib/put-away";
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
          label={t("Find someone")}
          placeholder={t("Find someone by name")}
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
      <Button variant="secondary" size="sm" disabled={busy} onClick={() => ask.mutate(p.code, { onError })} aria-label={t("Add {name}", { name: p.username })}>
        <UserPlusIcon /> {t("Add")}
      </Button>
    ),
    acceptButton: (p: Person) => (
      <Button size="sm" disabled={busy} onClick={() => accept.mutate(p.user_id, { onError })} aria-label={t("Accept {name}", { name: p.username })}>
        <CheckIcon /> {t("Accept")}
      </Button>
    ),
    declineButton: (p: Person) => (
      <Button variant="ghost" size="icon-sm" disabled={busy} onClick={() => decline.mutate(p.user_id, { onError })} aria-label={t("Decline {name}", { name: p.username })}>
        <XIcon />
      </Button>
    ),
  };
}

function FoundPeople({ q, chosen, choose }: { q: string; chosen: string | null; choose: (code: string) => void }) {
  const { data, error, refetch } = useQuery({ ...peopleSearchQuery(q), placeholderData: keepPreviousData });
  const { data: lists } = useQuery(friendsQuery);
  const { askButton, acceptButton } = useFriendButtons();
  const wide = useWideScreen();
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <PeopleLoading />;
  // The closest name, until another is chosen.
  const shown = data.find((p) => p.code === chosen) ?? data[0];
  if (!shown) return (
      <div className="flex flex-col items-start gap-5">
        <p className="text-muted-foreground">{t("Nobody has a name close to “{name}”.", { name: q })}</p>
        <Challenge variant="secondary" />
      </div>
    );
  return (
    <div className={PEOPLE_AND_PREVIEW}>
      <PersonCards label={t("People found")}>
        {data.map((p) => {
          const relation = lists && relationIn(lists, p.user_id);
          return (
            <PersonCard
              key={p.user_id}
              person={p}
              detail={relation === "friends" ? t("Friend") : relation === "sent" ? t("Request sent") : relation === "received" && t("Wants to be friends")}
              onPreview={() => choose(p.code)}
              current={wide && p === shown}
            >
              {relation === "none" ? askButton(p) : relation === "received" && acceptButton(p)}
            </PersonCard>
          );
        })}
      </PersonCards>
      {wide && <PersonPreview key={shown.user_id} person={shown} />}
    </div>
  );
}

function PeopleToMeet() {
  const { data, error, refetch } = useQuery(friendsQuery);
  const { data: mutual = [], isPending: suggesting } = useQuery(suggestionsQuery);
  const { data: similar = [], isPending: comparing } = useQuery(similarPeopleQuery);
  const { askButton, acceptButton, declineButton } = useFriendButtons();
  const { isAway, isKnown, dismiss } = useDismiss();
  const asks = useAsks();
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data || suggesting || comparing || !isKnown) return <PeopleLoading />;
  // Each one says why they are here: no need of a part for each reason.
  const suggested = [...mutual, ...similar].filter((p) => !isAway("person", p.user_id));
  if ((asks?.received.length ?? 0) + data.received.length + data.sent.length + suggested.length === 0)
    return (
      <NoOne title={t("Nobody to suggest yet")}>
        <p>{t("Rank a few albums to meet people with the same taste, or find someone by name.")}</p>
        <Challenge size="lg" className="mt-6" />
      </NoOne>
    );
  return (
    <div className="flex flex-col gap-8">
      {asks && asks.received.length > 0 && (
        <section aria-label={t("They ask you to rank")}>
          <h2 className="mb-4 text-2xl">{t("They ask you to rank")}</h2>
          <ul className="grid gap-3 lg:grid-cols-2">
            {asks.received.map((ask) => (
              <li key={ask.token} className="min-w-0">
                <NewAsk latest={ask} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <Cards title={t("Requests")} people={data.received} detail={() => t("Wants to be friends")}>
        {(p) => (
          <>
            {acceptButton(p)}
            {declineButton(p)}
          </>
        )}
      </Cards>
      <Cards title={t("Suggestions")} people={suggested} detail={reasonOf}>
        {(p) => (
          <>
            {askButton(p)}
            <Button variant="ghost" size="icon-sm" onClick={() => dismiss("person", p.user_id)} aria-label={t("Don’t suggest {name}", { name: p.username })}>
              <XIcon />
            </Button>
          </>
        )}
      </Cards>
      {/* Taking a request back is rare: their profile does it. */}
      <Cards title={t("Waiting for an answer")} people={data.sent} detail={() => t("Request sent")} />
    </div>
  );
}

const reasonOf = (p: Suggestion | SimilarPerson) =>
  "nb_mutual_friends" in p
    ? t("{friends} in common", { friends: plural(p.nb_mutual_friends, "friend") })
    : p.compatibility === null
      ? t("Loves the same kind of music")
      : t("{share} compatible", { share: percent(p.compatibility) });

interface CardsProps<T extends Person> {
  title: string;
  people: T[];
  /** Why this person is here. */
  detail: (person: T) => string;
  children?: (person: T) => ReactNode;
}

function Cards<T extends Person>({ title, people, detail, children }: CardsProps<T>) {
  if (people.length === 0) return null;
  return (
    <section aria-label={title}>
      <h2 className="mb-4 text-2xl">{title}</h2>
      <PersonCards>
        {people.map((person) => (
          <PersonCard key={person.user_id} person={person} detail={detail(person)}>
            {children?.(person)}
          </PersonCard>
        ))}
      </PersonCards>
    </section>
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
  const choose = (code: string) => setParams({ q, u: code }, { replace: true, preventScrollReset: true });
  return { q, typed, type, searchNow: () => search(typed), chosen, choose };
}
