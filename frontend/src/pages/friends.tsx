import { useQuery } from "@tanstack/react-query";
import { UserPlusIcon } from "lucide-react";
import { Link, Navigate, Outlet, useLocation, useSearchParams } from "react-router";
import { ErrorState } from "@/components/feedback";
import { LIST_AND_PROFILE, LIST_SIDE, NoOne, PeopleLoading, ProfilePreview } from "@/components/people";
import { PendingRequests } from "@/components/pending-requests";
import { PersonRow } from "@/components/person-row";
import { buttonVariants } from "@/components/ui/button";
import { Tab, Tabs } from "@/components/ui/tabs";
import { friendsQuery, useMe } from "@/lib/queries";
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
      <div className="flex flex-wrap items-center justify-between gap-4 pt-6 pb-8">
        <h1 className="text-3xl sm:text-4xl">Friends</h1>
        <Tabs label="Friends" className="mb-0">
          <Tab to="/friends" active={pathname === "/friends"}>Your friends</Tab>
          <Tab to={ADD} active={pathname === ADD}>
            Add friends
            <PendingRequests className="ml-2 inline-grid" />
          </Tab>
          <Tab to={MAP} active={pathname === MAP}>Taste map</Tab>
        </Tabs>
      </div>
      <Outlet />
    </>
  );
}

/** Nothing to press beside a name: taking a friend out is rare, and is done on their profile. */
export function FriendList() {
  const { data, error, refetch } = useQuery(friendsQuery);
  const [params, setParams] = useSearchParams();
  const wide = useWideScreen();
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <PeopleLoading />;
  const { friends } = data;
  // Someone is always shown: the first one, until another is chosen, or once the one shown is no longer a friend.
  const shown = friends.find((f) => f.username === params.get("u")) ?? friends[0];
  if (!shown)
    return (
      <NoOne title="Rank with your friends">
        <p>See how compatible you are, the songs you both love, and those that divide you.</p>
        <Link to={ADD} className={buttonVariants({ className: "mt-6" })}>
          <UserPlusIcon /> Add friends
        </Link>
      </NoOne>
    );
  return (
    <div className={LIST_AND_PROFILE}>
      <ul aria-label="Your friends" className={LIST_SIDE}>
        {friends.map((f) => (
          <PersonRow
            key={f.user_id}
            person={f}
            onPreview={() => setParams({ u: f.username }, { replace: true, preventScrollReset: true })}
            current={wide && f === shown}
          />
        ))}
      </ul>
      {wide && <ProfilePreview key={shown.user_id} username={shown.username} />}
    </div>
  );
}
