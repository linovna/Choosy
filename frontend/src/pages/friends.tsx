import { useQuery } from "@tanstack/react-query";
import { ChevronDownIcon, UserPlusIcon } from "lucide-react";
import { useState } from "react";
import { Link, Navigate, Outlet, useLocation, useSearchParams } from "react-router";
import { Challenge } from "@/components/challenge";
import { ErrorState } from "@/components/feedback";
import { GroupInvites } from "@/components/groups";
import { PageHead } from "@/components/page-head";
import { NoOne, PEOPLE_AND_PREVIEW, PeopleLoading, PersonCard, PersonCards, PersonPreview } from "@/components/people";
import { WaitingToAdd } from "@/components/waiting";
import { Button, buttonVariants } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { SearchField } from "@/components/ui/search-field";
import { Tab, Tabs } from "@/components/ui/tabs";
import { cn } from "@/lib/cn";
import { normalize, percent } from "@choosy/shared/format";
import { FRIEND_ORDERS, inOrder, type FriendOrderName } from "@choosy/shared/friends";
import { t } from "@choosy/shared/i18n";
import { friendsQuery, friendTastesQuery, useMe } from "@choosy/shared/queries";
import { useWideScreen } from "@/lib/wide-screen";

const ADD = "/friends/add";
const MAP = "/friends/map";
const GROUPS = "/friends/groups";

/** One's friends on one side, meeting people on the other. */
export function FriendsPage() {
  const { data: me } = useMe();
  const { pathname } = useLocation();
  if (!me) return null;
  // A guest has no friend, and may be in a group.
  if (me.is_guest) {
    if (pathname !== GROUPS) return <Navigate to="/" replace />;
    return (
      <>
        <title>{t("{page} · Choosy", { page: t("Groups") })}</title>
        <PageHead title={t("Groups")} />
        <Outlet />
      </>
    );
  }
  return (
    <>
      <title>{t("{page} · Choosy", { page: t("Friends") })}</title>
      <PageHead title={t("Friends")} />
      <Tabs label={t("Friends")} className={pathname === MAP ? "mb-3" : undefined}>
        <Tab to="/friends" active={pathname === "/friends"}>{t("Your friends")}</Tab>
        <Tab to={GROUPS} active={pathname === GROUPS}>{t("Groups")}</Tab>
        <Tab to={ADD} active={pathname === ADD}>
          {t("Add friends // a tab")}
          <WaitingToAdd className="ml-2 inline-grid align-middle" />
        </Tab>
        <Tab to={MAP} active={pathname === MAP}>{t("Taste map")}</Tab>
      </Tabs>
      {pathname !== MAP && <GroupInvites />}
      <Outlet />
    </>
  );
}

const isOrder = (name: string | null): name is FriendOrderName => name !== null && name in FRIEND_ORDERS;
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
      <NoOne title={t("Rank with your friends")}>
        <p>{t("See how compatible you are, the songs you both love, and those that divide you.")}</p>
        <Link to={ADD} className={buttonVariants({ className: "mt-6" })}>
          <UserPlusIcon /> {t("Add friends")}
        </Link>
        <Challenge variant="ghost" className="mt-2" />
      </NoOne>
    );
  const asked = params.get("sort");
  const order = isOrder(asked) ? asked : "closest";
  const show = (change: Record<string, string>) =>
    setParams({ ...Object.fromEntries(params), ...change }, { replace: true, preventScrollReset: true });
  const tasteOf = new Map(tastes?.map((taste) => [taste.user_id, taste]));
  const lines = inOrder(data.friends.map((f) => ({ ...f, taste: tasteOf.get(f.user_id) })), order).filter(({ friend }) => normalize(friend.username).includes(normalize(typed)));
  const friends = lines.map(({ friend }) => friend);
  // Someone is always shown: the first one, until another is chosen, or once the one shown is no longer there.
  const shown = friends.find((f) => f.code === params.get("u")) ?? friends[0];
  return (
    <div className={PEOPLE_AND_PREVIEW}>
      <div>
        <div className="mb-5 flex items-center justify-between gap-3">
          {data.friends.length >= SEARCHED_FROM && (
            <SearchField label={t("Find a friend")} placeholder={t("Find a friend")} value={typed} onChange={setTyped} maxLength={50} autoComplete="off" className="min-w-0 flex-1 sm:max-w-72" />
          )}
          <Menu>
            <MenuTrigger render={<Button variant="ghost" size="sm" className="ml-auto" />}>
              <span className="sr-only">{t("Sort by")}</span> {t(FRIEND_ORDERS[order].label)} <ChevronDownIcon />
            </MenuTrigger>
            <MenuContent>
              {(Object.keys(FRIEND_ORDERS) as FriendOrderName[]).map((by) => (
                <MenuItem key={by} onClick={() => show({ sort: by })} className={cn(by === order && "bg-foreground/8")}>
                  {t(FRIEND_ORDERS[by].label)}
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        </div>
        {friends.length === 0 && <p className="text-muted-foreground">{t("None of your friends has a name like “{name}”.", { name: typed.trim() })}</p>}
        <PersonCards label={t("Your friends")}>
          {lines.map(({ friend: f, line }) => (
            <PersonCard
              key={f.user_id}
              person={f}
              detail={<Compatible score={f.taste?.compatibility ?? null} />}
              line={line}
              onPreview={() => show({ u: f.code })}
              current={wide && f === shown}
            />
          ))}
        </PersonCards>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-3xl bg-card p-5">
          <p className="max-w-md text-sm text-muted-foreground">{t("Someone who is not on Choosy? They rank the same music, without an account, then you compare.")}</p>
          <Challenge variant="secondary" />
        </div>
      </div>
      {wide && shown && <PersonPreview key={shown.user_id} person={shown} />}
    </div>
  );
}

function Compatible({ score }: { score: number | null }) {
  // What is said of them tells why.
  if (score === null) return null;
  return t("<b>{share}</b> compatible", { share: percent(score), b: (words) => <span className="font-semibold text-primary-text tabular-nums">{words}</span> });
}
