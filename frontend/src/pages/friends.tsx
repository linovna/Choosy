import { useQuery } from "@tanstack/react-query";
import { ChevronDownIcon, UserPlusIcon } from "lucide-react";
import { useState } from "react";
import { Link, Navigate, Outlet, useLocation, useSearchParams } from "react-router";
import { ErrorState } from "@/components/feedback";
import { PageHead } from "@/components/page-head";
import { NoOne, PEOPLE_AND_PREVIEW, PeopleLoading, PersonCard, PersonCards, PersonPreview } from "@/components/people";
import { PendingRequests } from "@/components/pending-requests";
import { Button, buttonVariants } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { SearchField } from "@/components/ui/search-field";
import { Tab, Tabs } from "@/components/ui/tabs";
import type { FriendTaste, Person } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { normalize, percent } from "@choosy/shared/format";
import { friendsQuery, friendTastesQuery, useMe } from "@choosy/shared/queries";
import { useWideScreen } from "@/lib/wide-screen";

const ADD = "/friends/add";
const MAP = "/friends/map";

/** One's friends on one side, meeting people on the other. */
export function FriendsPage() {
  const { data: me } = useMe();
  const { pathname } = useLocation();
  if (!me) return null;
  if (me.is_guest) return <Navigate to="/" replace />;
  return (
    <>
      <title>Friends · Choosy</title>
      <PageHead title="Friends" />
      <Tabs label="Friends" className={pathname === MAP ? "mb-3" : undefined}>
        <Tab to="/friends" active={pathname === "/friends"}>Your friends</Tab>
        <Tab to={ADD} active={pathname === ADD}>
          Add friends
          <PendingRequests className="mb-2 ml-1.5 inline-block" />
        </Tab>
        <Tab to={MAP} active={pathname === MAP}>Taste map</Tab>
      </Tabs>
      <Outlet />
    </>
  );
}

const SORTS = { compatible: "Most compatible", newest: "Newest friends", name: "Name" };
type Sort = keyof typeof SORTS;
/** With fewer, all of them are in sight. */
const SEARCHED_FROM = 8;

/** Nothing to press on a card but the person: taking a friend out is rare, and is done on their profile. */
export function FriendList() {
  const { data, error, refetch } = useQuery(friendsQuery);
  const { data: tastes, isPending: comparing } = useQuery(friendTastesQuery);
  const [params, setParams] = useSearchParams();
  const [typed, setTyped] = useState("");
  const wide = useWideScreen();
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  // Without their scores, they would change places under the pointer.
  if (!data || comparing) return <PeopleLoading />;
  if (data.friends.length === 0)
    return (
      <NoOne title="Rank with your friends">
        <p>See how compatible you are, the songs you both love, and those that divide you.</p>
        <Link to={ADD} className={buttonVariants({ className: "mt-6" })}>
          <UserPlusIcon /> Add friends
        </Link>
      </NoOne>
    );
  const asked = params.get("sort");
  const sort: Sort = asked === "newest" || asked === "name" ? asked : "compatible";
  const show = (change: Record<string, string>) =>
    setParams({ ...Object.fromEntries(params), ...change }, { replace: true, preventScrollReset: true });
  const tasteOf = new Map(tastes?.map((taste) => [taste.user_id, taste]));
  const friends = sorted(data.friends, tasteOf, sort).filter((f) => normalize(f.username).includes(normalize(typed)));
  // Someone is always shown: the first one, until another is chosen, or once the one shown is no longer there.
  const shown = friends.find((f) => f.code === params.get("u")) ?? friends[0];
  return (
    <div className={PEOPLE_AND_PREVIEW}>
      <div>
        <div className="mb-5 flex items-center justify-between gap-3">
          {data.friends.length >= SEARCHED_FROM && (
            <SearchField label="Find a friend" placeholder="Find a friend" value={typed} onChange={setTyped} maxLength={50} autoComplete="off" className="min-w-0 flex-1 sm:max-w-72" />
          )}
          <Menu>
            <MenuTrigger render={<Button variant="ghost" size="sm" className="ml-auto" />}>
              <span className="sr-only">Sort by</span> {SORTS[sort]} <ChevronDownIcon />
            </MenuTrigger>
            <MenuContent>
              {(Object.keys(SORTS) as Sort[]).map((by) => (
                <MenuItem key={by} onClick={() => show({ sort: by })} className={cn(by === sort && "bg-foreground/8")}>
                  {SORTS[by]}
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        </div>
        {friends.length === 0 && <p className="text-muted-foreground">None of your friends has a name like “{typed.trim()}”.</p>}
        <PersonCards label="Your friends">
          {friends.map((f) => (
            <PersonCard
              key={f.user_id}
              person={f}
              detail={<Compatible score={tasteOf.get(f.user_id)?.compatibility ?? null} />}
              onPreview={() => show({ u: f.code })}
              current={wide && f === shown}
            />
          ))}
        </PersonCards>
      </div>
      {wide && shown && <PersonPreview key={shown.user_id} person={shown} />}
    </div>
  );
}

function Compatible({ score }: { score: number | null }) {
  if (score === null) return "Not compared yet";
  return (
    <>
      <span className="font-semibold text-primary-text tabular-nums">{percent(score)}</span> compatible
    </>
  );
}

/** They come sorted by name, which settles the ties. Those who cannot be compared are last. */
function sorted(friends: Person[], tasteOf: Map<number, FriendTaste>, sort: Sort) {
  if (sort === "name") return friends;
  const rank = ({ user_id }: Person) => {
    const taste = tasteOf.get(user_id);
    return sort === "newest" ? Date.parse(taste?.friends_since ?? "") || 0 : (taste?.compatibility ?? -1);
  };
  return friends.toSorted((a, b) => rank(b) - rank(a));
}
