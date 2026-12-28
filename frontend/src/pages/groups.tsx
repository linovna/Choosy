import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeftIcon, ChevronDownIcon, EllipsisIcon, LinkIcon, LogOutIcon, PencilIcon, PlusIcon, ShareIcon, ShieldIcon, ShieldOffIcon, Trash2Icon, UserPlusIcon, UsersIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";
import { SignInForm } from "@/components/account-form";
import { Avatar, AvatarCircle, AvatarStack } from "@/components/avatar";
import { BackLink } from "@/components/back-button";
import { DuelIcon } from "@/components/brand";
import { Cover } from "@/components/cover";
import { DeezerButton } from "@/components/deezer-button";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback";
import { FriendPicker, useClosestFriends } from "@/components/friend-picker";
import { GroupTogether } from "@/components/friends-together";
import { EditGroupDialog, NewGroupDialog } from "@/components/groups";
import { Halo } from "@/components/halo";
import { InviteFrame } from "@/components/invite-frame";
import { COVERS, ListTools } from "@/components/list-tools";
import { Compatible, NoOne, PEOPLE_AND_PREVIEW, PersonCard, PersonCards, PersonPreview } from "@/components/people";
import { useRowPlace } from "@/components/places";
import { SendButton } from "@/components/send-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { SearchField } from "@/components/ui/search-field";
import { Tab, Tabs } from "@/components/ui/tabs";
import { api, ApiError, session, type GroupMine, type GroupMusic, type GroupPage as Group, type GroupPodium, type GroupProposed, type GroupRanked, type Member, type Person, type Playlist } from "@choosy/shared/api";
import { thumbnail } from "@choosy/shared/cover-size";
import { plural, tn } from "@choosy/shared/format";
import { GROUP_ORDERS, GROUP_PARTS, listedOf, useGroupPodiums, type GroupOrder, type GroupPart } from "@choosy/shared/group-rankings";
import { chosenNames, leavingText, MANAGING, powersOver, proposedLine, roleText, waitingText } from "@choosy/shared/groups";
import { t } from "@choosy/shared/i18n";
import { byKind } from "@choosy/shared/kinds";
import { friendTastesQuery, groupPreviewQuery, groupQuery, groupsQuery, playlistsQuery, useGroupMutation, useIsSignedIn, useMe } from "@choosy/shared/queries";
import { useToPropose, type ToPropose as Proposable } from "@choosy/shared/to-propose";
import { groupMusicPath, groupPagePath, groupRankingsPath, joinText, joinUrl } from "@/lib/groups";
import { cn } from "@/lib/cn";
import { hasShareMenu } from "@/lib/invites";
import { loadApp } from "@/lib/load-app";
import { isBefore } from "@/lib/pages-behind";
import { usePreference } from "@/lib/preferences";
import { useStartRanking } from "@/lib/use-my-album";
import { useWideScreen } from "@/lib/wide-screen";

const TILES = "grid gap-x-6 gap-y-9 sm:grid-cols-2 xl:grid-cols-3";
/** What shows of a group before its name: twice as wide as high, for one large cover and four small ones. */
const TILE = "aspect-[2/1] w-full overflow-hidden rounded-3xl";

/** The groups I am in, under Friends: what each ranks, who is there, and what waits for me. A guest only joins. */
export function GroupsTab() {
  const { data, error, refetch } = useQuery(groupsQuery);
  const { data: me } = useMe();
  const [making, setMaking] = useState(false);
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data)
    return (
      <div className={TILES} aria-label={t("Loading")}>
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className={TILE} />
        ))}
      </div>
    );
  const canMake = me?.is_guest === false;
  return (
    <>
      {data.length === 0 ? (
        <NoOne title={t("Rank as a group")}>
          <p>{t("Flatmates, a team, a class: friends or not, your duels make one ranking.")}</p>
          {canMake && (
            <Button className="mt-6" onClick={() => setMaking(true)}>
              <PlusIcon /> {t("New group")}
            </Button>
          )}
        </NoOne>
      ) : (
        <ul aria-label={t("Your groups")} className={TILES}>
          {data.map((group) => (
            <GroupTile key={group.code} group={group} />
          ))}
          {canMake && (
            <li className="min-w-0">
              <button type="button" onClick={() => setMaking(true)} className="group block w-full text-left">
                <span className={cn(TILE, "grid place-items-center bg-card transition-colors group-hover:bg-elevated")}>
                  <PlusIcon className="size-9" aria-hidden />
                </span>
                <span className="mt-3 block text-lg leading-snug font-semibold">{t("New group")}</span>
              </button>
            </li>
          )}
        </ul>
      )}
      <NewGroupDialog open={making} onOpenChange={setMaking} />
    </>
  );
}

function GroupTile({ group: { code, name, people, nb_people: nbPeople, covers, to_rank: toRank } }: { group: GroupMine }) {
  const [next] = toRank;
  return (
    <li className="group relative min-w-0">
      <div className={cn(TILE, "transition group-hover:brightness-115")}>
        <Mosaic covers={covers} />
      </div>
      <div className="mt-3 flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <Link to={groupPagePath(code)} className="block truncate text-lg leading-snug font-semibold after:absolute after:inset-0 after:rounded-3xl">
            {name}
          </Link>
          <p className="truncate text-sm text-muted-foreground">{plural(nbPeople, "member")}</p>
        </div>
        <span aria-hidden>
          <AvatarStack people={people} />
        </span>
      </div>
      {next && (
        <p className="mt-2 flex items-center gap-2 text-sm">
          <Cover src={thumbnail(next.picture_med)} className="size-6 rounded-md" />
          <span className="truncate">
            {toRank.length === 1 ? t("To rank: {title}", { title: next.title }) : tn(toRank.length - 1, "To rank: {title}, and {n} more", "To rank: {title}, and {n} more", { title: next.title })}
          </span>
        </p>
      )}
    </li>
  );
}

/** Of what they rank together, the most shared first. */
function Mosaic({ covers }: { covers: string[] }) {
  const [first] = covers;
  if (!first) return <p className="grid size-full place-items-center bg-card px-8 text-center text-sm text-balance text-muted-foreground">{t("Nothing in common yet")}</p>;
  if (covers.length === 1)
    return (
      <div className="relative isolate grid size-full place-items-center overflow-hidden bg-card">
        <Halo src={thumbnail(first)} opacity={0.6} className="-z-10" />
        <Cover src={first} className="h-4/5" />
      </div>
    );
  const isFull = covers.length >= 5;
  return (
    <div className={cn("grid size-full gap-0.5", isFull ? "grid-cols-4 grid-rows-2" : "grid-cols-2")}>
      {covers.slice(0, isFull ? 5 : 2).map((cover, i) => (
        <Cover key={cover} src={i === 0 || !isFull ? cover : thumbnail(cover)} className={cn("size-full rounded-none", isFull && i === 0 && "col-span-2 row-span-2")} />
      ))}
    </div>
  );
}

const isGone = (error: unknown) => error instanceof ApiError && error.status === 404;

function GroupGone() {
  return (
    <EmptyState icon={<UsersIcon />} title={t("This group is gone")} action={<Link to="/" className={buttonVariants()}>{t("Go home")}</Link>}>
      {t("It ended, or the link is wrong.")}
    </EmptyState>
  );
}

/** A group: what its members rank together under one tab, who they are under the other. */
export function GroupPage() {
  const { code = "" } = useParams();
  const [params] = useSearchParams();
  const { data: group, error, refetch } = useQuery(groupQuery(code));
  if (isGone(error)) return <GroupGone />;
  if (error && !group) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!group) return <Skeleton className="h-72 rounded-3xl" />;
  const isPeople = params.get("tab") === "members";
  return (
    <>
      <title>{t("{page} · Choosy", { page: group.name })}</title>
      <Head group={group} isPeople={isPeople} />
      <Tabs label={group.name}>
        <Tab to={{ search: "" }} active={!isPeople}>
          {t("Rankings")}
        </Tab>
        <Tab to={{ search: "tab=members" }} active={isPeople}>
          {t("Members")}
        </Tab>
      </Tabs>
      {isPeople ? (
        <Members group={group} />
      ) : (
        <div className="flex flex-col gap-10">
          <ToRank group={group} />
          {/* What is proposed says enough of what is to come. */}
          {(group.rankings.length > 0 || group.proposed.length === 0) && <Rankings group={group} />}
        </div>
      )}
    </>
  );
}

function Head({ group, isPeople }: { group: Group; isPeople: boolean }) {
  const { name, role, is_full: isFull } = group;
  const join = useGroupMutation(() => api.joinGroup(group.code));
  return (
    <header className="relative isolate pt-5 pb-8 lg:pt-0">
      <div className="pointer-events-none absolute inset-x-[-50vw] -top-8 -bottom-10 -z-10 overflow-hidden mask-b-from-20%" aria-hidden>
        <Halo src={thumbnail((group.proposed[0] ?? group.rankings[0])?.picture_med ?? null)} opacity={0.25} className="scale-150 saturate-150" />
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-5">
        <AvatarCircle people={group.people} className="size-20 sm:size-28" />
        <div className="min-w-0 flex-1 basis-40">
          <h1 className="text-3xl leading-[1.1] wrap-break-word sm:text-4xl xl:text-[2.75rem]">{name}</h1>
          <p className="mt-1.5">{plural(group.nb_people, "member")}</p>
          <p className="text-sm text-muted-foreground">{group.is_open ? t("Open to everyone") : t("By invitation")}</p>
        </div>
        {role !== null && (
          <div className="sm:order-last">
            <GroupMenu group={group} />
          </div>
        )}
        {/* On a phone, on its own line. */}
        <div className="empty:hidden max-sm:w-full">
          {role === null ? (
            <Button size="lg" busy={join.isPending} disabled={isFull} onClick={() => join.mutate(undefined, { onError: (error) => toast.error(error.message) })}>
              {isFull ? t("This group is full") : t("Join")}
            </Button>
          ) : (
            isPeople && !isFull && <Invite group={group} />
          )}
        </div>
      </div>
    </header>
  );
}

/** Friends who are not in it, chosen inside Choosy; a link for the others. A guest has the link only. */
function Invite({ group }: { group: Group }) {
  const { data: me } = useMe();
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<Person[]>([]);
  const friends = useClosestFriends();
  const invite = useGroupMutation((people: Person[]) => api.inviteToGroup(group.code, people.map((p) => p.user_id)));
  if (!me) return null;
  const isIn = new Set(group.members.map((m) => m.user_id));
  const waits = new Map(group.waiting.map((p) => [p.user_id, waitingText(p)]));
  const others = friends?.filter((p) => !isIn.has(p.user_id)) ?? [];
  if (me.is_guest || friends?.length === 0) return <InviteLink group={group} title={t("Invite with a link")} />;
  const change = (isOpen: boolean) => {
    setOpen(isOpen);
    setChosen([]);
  };
  return (
    <>
      <Button size="lg" onClick={() => change(true)}>
        <UserPlusIcon /> {t("Invite")}
      </Button>
      <Dialog open={open} onOpenChange={change} title={t("Invite to {group}", { group: group.name })}>
        {others.length > 0 && <FriendPicker friends={others} chosen={chosen} onChange={setChosen} stateOf={(p) => (waits.get(p.user_id))} isOff={(p) => waits.has(p.user_id)} />}
        {chosen.length > 0 ? (
          <Button size="lg" busy={invite.isPending} onClick={() => invite.mutate(chosen, { onSuccess: () => setChosen([]), onError: (error) => toast.error(error.message) })}>
            {t("Invite {names}", { names: chosenNames(chosen) })}
          </Button>
        ) : (
          <InviteLink group={group} title={t("Send a link")} isCalm />
        )}
      </Dialog>
    </>
  );
}

function InviteLink({ group, title, isCalm = false }: { group: Group; title: string; isCalm?: boolean }) {
  return (
    <SendButton size="lg" variant={isCalm ? "secondary" : "primary"} copied={t("Link copied")} icon={hasShareMenu() ? <ShareIcon /> : <LinkIcon />} message={{ text: joinText(group), url: joinUrl(group.code) }}>
      {title}
    </SendButton>
  );
}

function GroupMenu({ group }: { group: Group }) {
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<"edit" | "leave" | "end" | null>(null);
  const isManager = group.role === "manager";
  const isLast = group.nb_people === 1;
  const leave = useGroupMutation(() => api.leaveGroup(group.code));
  const end = useGroupMutation(() => api.endGroup(group.code));
  const away = { onSuccess: () => void navigate("/friends/groups", { replace: true }) };
  return (
    <>
      <Menu>
        <MenuTrigger render={<Button variant="ghost" size="icon" />} aria-label={t("Options for {name}", { name: group.name })}>
          <EllipsisIcon />
        </MenuTrigger>
        <MenuContent>
          {isManager && (
            <MenuItem onClick={() => setDialog("edit")}>
              <PencilIcon /> {t("Edit")}
            </MenuItem>
          )}
          {/* A guest left alone deletes nothing: they leave, and the group ends. */}
          {!(isLast && isManager) && (
            <MenuItem onClick={() => setDialog("leave")}>
              <LogOutIcon /> {t("Leave")}
            </MenuItem>
          )}
          {isManager && (
            <MenuItem destructive onClick={() => setDialog("end")}>
              <Trash2Icon /> {t("Delete")}
            </MenuItem>
          )}
        </MenuContent>
      </Menu>
      <EditGroupDialog group={group} open={dialog === "edit"} onOpenChange={(open) => setDialog(open ? "edit" : null)} />
      <ConfirmDialog
        open={dialog === "leave"}
        onOpenChange={(open) => setDialog(open ? "leave" : null)}
        title={t("Leave {name}?", { name: group.name })}
        description={leavingText(group)}
        confirmLabel={t("Leave")}
        busy={leave.isPending}
        error={leave.error?.message}
        onConfirm={() => leave.mutate(undefined, away)}
      />
      <ConfirmDialog
        open={dialog === "end"}
        onOpenChange={(open) => setDialog(open ? "end" : null)}
        title={t("Delete {title}?", { title: group.name })}
        description={t("The group ends for everyone. Each of you keeps your own rankings.")}
        confirmLabel={t("Delete")}
        busy={end.isPending}
        error={end.error?.message}
        onConfirm={() => end.mutate(undefined, away)}
      />
    </>
  );
}

function Members({ group }: { group: Group }) {
  const { data: me } = useMe();
  const [leaving, setLeaving] = useState<Member | null>(null);
  const takeBack = useGroupMutation((userId: number) => api.takeBackGroupInvite(group.code, userId));
  const remove = useGroupMutation((userId: number) => api.removeMember(group.code, userId));
  const setManager = useGroupMutation((member: Member) => api.setManager(group.code, member.user_id, !member.is_manager));
  const { data: tastes, isPending: comparing } = useQuery({ ...friendTastesQuery, enabled: me?.is_guest === false });
  const scoreOf = (member: Member) => tastes?.find((taste) => taste.user_id === member.user_id)?.compatibility ?? null;
  const [params, setParams] = useSearchParams();
  const wide = useWideScreen();
  const hidden = group.nb_people - group.members.length;
  // A guest has no profile, and sees that of nobody.
  const isClosed = (member: Member) => member.is_guest || me?.is_guest !== false;
  // Someone is always shown, as among one's friends: the closest to me, with whom there is the most to see, until another is chosen.
  const others = group.members.filter((m) => m.user_id !== me?.user_id && !isClosed(m));
  const [closest] = others.toSorted((a, b) => (scoreOf(b) ?? -1) - (scoreOf(a) ?? -1));
  const shown = others.find((m) => m.code === params.get("u")) ?? (comparing ? undefined : closest);
  const show = (code: string) => setParams({ tab: "members", u: code }, { replace: true, preventScrollReset: true });
  return (
    <section aria-label={t("Members")} className={cn(others.length > 0 && PEOPLE_AND_PREVIEW)}>
      <div>
        <PersonCards>
          {group.members.map((member) => {
            const isMe = member.user_id === me?.user_id;
            const role = roleText(member, isMe);
            const score = scoreOf(member);
            const alike = score !== null && <Compatible score={score} />;
            const { canName, canUnname, canRemove } = powersOver(group, member, isMe);
            const manage = () => setManager.mutate(member, { onError: (error) => toast.error(error.message) });
            const more = (canName || canUnname || canRemove) && (
              <Menu>
                <MenuTrigger render={<Button variant="ghost" size="icon-sm" busy={setManager.isPending && setManager.variables?.user_id === member.user_id} />} aria-label={t("Options for {name}", { name: member.username })}>
                  <EllipsisIcon />
                </MenuTrigger>
                <MenuContent className="max-w-72">
                  {canName && (
                    <MenuItem onClick={manage} className="items-start">
                      <ShieldIcon className="mt-0.5 shrink-0" />
                      <span>
                        {t("Make manager")}
                        <span className="block text-xs font-normal text-muted-foreground">{t(MANAGING)}</span>
                      </span>
                    </MenuItem>
                  )}
                  {canUnname && (
                    <MenuItem onClick={manage}>
                      <ShieldOffIcon /> {isMe ? t("Stop managing") : t("No longer a manager")}
                    </MenuItem>
                  )}
                  {canRemove && (
                    <MenuItem destructive onClick={() => setLeaving(member)}>
                      <XIcon /> {t("Remove")}
                    </MenuItem>
                  )}
                </MenuContent>
              </Menu>
            );
            return (
              <PersonCard
                key={member.user_id}
                person={member}
                detail={role ?? alike}
                line={role && alike}
                isClosed={isClosed(member)}
                onPreview={isMe ? undefined : () => show(member.code)}
                current={wide && member === shown}
                corner={more}
              />
            );
          })}
          {/* They count once they accept. */}
          {group.waiting.map((person) => (
            <PersonCard
              key={person.user_id}
              person={person}
              detail={waitingText(person)}
              isClosed
              corner={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  busy={takeBack.isPending && takeBack.variables === person.user_id}
                  aria-label={t("Take back the invitation of {name}", { name: person.username })}
                  onClick={() => takeBack.mutate(person.user_id, { onError: (error) => toast.error(error.message) })}
                >
                  <XIcon />
                </Button>
              }
            />
          ))}
        </PersonCards>
        {hidden > 0 && <p className="mt-4 text-sm text-muted-foreground">{t("And {others}", { others: plural(hidden, group.role === null ? "private member" : "other") })}</p>}
      </div>
      {wide && shown && <PersonPreview key={shown.user_id} person={shown} />}
      <ConfirmDialog
        open={leaving !== null}
        onOpenChange={(open) => !open && setLeaving(null)}
        title={t("Remove {name}?", { name: leaving?.username ?? "" })}
        description={t("Their duels no longer count, and the link won’t let them in again. They are not told.")}
        confirmLabel={t("Remove")}
        busy={remove.isPending}
        error={remove.error?.message}
        onConfirm={() => leaving && remove.mutate(leaving.user_id, { onSuccess: () => setLeaving(null) })}
      />
    </section>
  );
}

/** What members propose: it stays until I ranked it, and someone else too. */
function ToRank({ group }: { group: Group }) {
  const { data: me } = useMe();
  const { data: playlists } = useQuery(playlistsQuery);
  const [proposing, setProposing] = useState(false);
  const row = useRowPlace("proposed");
  if (group.role === null || !me) return null;
  // A guest ranks what the others propose.
  const canPropose = !me.is_guest;
  if (group.proposed.length === 0 && !canPropose) return null;
  return (
    <section aria-label={t("Rank together")}>
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="text-2xl">{t("Rank together")}</h2>
        {canPropose && group.proposed.length > 0 && (
          <Button variant="secondary" size="sm" aria-label={t("Propose an album")} onClick={() => setProposing(true)}>
            <PlusIcon /> {t("Propose")}
          </Button>
        )}
      </div>
      {group.proposed.length > 0 ? (
        <ul ref={row} className={CARDS}>
          {group.proposed.map((music) => (
            <Proposed key={`${music.kind} ${music.deezer_id}`} group={group} music={music} mine={playlists?.find((p) => p.role === "owner" && p.kind === music.kind && p.deezer_id === music.deezer_id)} />
          ))}
        </ul>
      ) : (
        <button type="button" aria-label={t("Propose an album")} onClick={() => setProposing(true)} className="flex w-full max-w-md items-center gap-4 rounded-3xl bg-card p-5 text-left transition-colors hover:bg-elevated">
          <PlusIcon className="size-6 shrink-0" aria-hidden />
          <span>
            <span className="block font-semibold">{t("Propose an album")}</span>
            <span className="block text-sm text-muted-foreground">{t("Everyone ranks it, then your podium shows.")}</span>
          </span>
        </button>
      )}
      <Dialog open={proposing} onOpenChange={setProposing} title={t("Propose to {group}", { group: group.name })}>
        {proposing && <ToPropose group={group} onDone={() => setProposing(false)} />}
      </Dialog>
    </section>
  );
}

/** Side by side on a phone, where the next one shows; a grid with more room. */
const CARDS = "-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 xl:grid-cols-3";
const CARD = "relative isolate w-72 shrink-0 snap-start overflow-hidden rounded-3xl bg-card p-4 only:w-full sm:w-auto sm:only:w-auto";

function Proposed({ group, music, mine }: { group: Group; music: GroupProposed; mine: Playlist | undefined }) {
  const { data: me } = useMe();
  const navigate = useNavigate();
  const from = { state: { from: groupPagePath(group.code) } };
  const { start, isStarting } = useStartRanking(music, ({ playlist_id }) => void navigate(`/playlists/${playlist_id}/duel`, from));
  const withdraw = useGroupMutation(() => api.withdrawFromGroup(group.code, music.kind, music.deezer_id));
  return (
    <li className={cn(CARD, "flex items-center gap-4")}>
      <Halo src={thumbnail(music.picture_med)} opacity={0.45} className="-z-10 saturate-150" />
      <Cover src={music.picture_med} className="size-22 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className={cn("truncate font-semibold", music.can_remove && "pr-6")}>{music.title}</p>
        <p className="truncate text-sm text-foreground/75">{proposedLine(music, group, me?.user_id)}</p>
        {!music.is_ranked && (
          <Button size="sm" className="mt-2" busy={isStarting} aria-label={`${t("Rank it")}, ${music.title}`} onClick={() => (mine ? void navigate(`/playlists/${mine.playlist_id}/duel`, from) : start())}>
            {t("Rank it")}
          </Button>
        )}
      </div>
      {music.can_remove && (
        <Button
          variant="ghost"
          size="icon-sm"
          className="absolute top-2 right-2"
          busy={withdraw.isPending}
          aria-label={`${t("Stop proposing it")}, ${music.title}`}
          onClick={() => withdraw.mutate(undefined, { onError: (error) => toast.error(error.message) })}
        >
          <XIcon />
        </Button>
      )}
    </li>
  );
}

/** My music, then any album once it is searched. One touch proposes it. */
function ToPropose({ group, onDone }: { group: Group; onDone: () => void }) {
  const [typed, setTyped] = useState("");
  const { found, isComing, error } = useToPropose(group, typed);
  const propose = useGroupMutation(({ music }: Proposable) => api.proposeToGroup(group.code, music));
  return (
    <>
      <SearchField label={t("Search an album")} placeholder={t("Search an album")} value={typed} onChange={setTyped} maxLength={100} autoComplete="off" />
      {/* Always as high: the window does not jump at each letter. */}
      <div className="-mx-6 h-[55dvh] overflow-y-auto px-6 py-1" aria-busy={isComing}>
        <ul className="grid grid-cols-3 gap-3">
          {found.map((one) => (
            <li key={one.key} className="min-w-0">
              <button
                type="button"
                disabled={propose.isPending || one.isThere}
                onClick={() => propose.mutate(one, { onSuccess: onDone, onError: (failure) => toast.error(failure.message) })}
                className="block w-full rounded-cover text-left transition hover:brightness-115 disabled:opacity-60"
              >
                <Cover src={one.picture_med} className="w-full" />
                <span className="mt-2 block truncate text-xs font-semibold sm:text-sm">{one.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{one.isThere ? t("Already in the group") : one.artist}</span>
              </button>
            </li>
          ))}
          {isComing && Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="aspect-square w-full rounded-cover" />)}
        </ul>
        {!isComing && found.length === 0 && <p className="py-6 text-center text-muted-foreground">{error?.message ?? (typed.trim() ? t("Nothing by that name") : t("The group has all your music. Search any other album."))}</p>}
      </div>
    </>
  );
}

/** Two rows on a large screen. */
const ON_PAGE = 6;

/** What at least two of them rank: the podium of the most shared ones, and the way to the others. */
function Rankings({ group }: { group: Group }) {
  const { code, rankings } = group;
  const podiumOf = useGroupPodiums(code);
  const row = useRowPlace("rankings");
  return (
    <section aria-label={t("Rankings")}>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 className="text-2xl">{t("Rankings")}</h2>
        {rankings.length > ON_PAGE && (
          <Link to={groupRankingsPath(code)} className="text-sm font-semibold text-muted-foreground hover:text-foreground">
            {t("See all {n}", { n: rankings.length })}
          </Link>
        )}
      </div>
      {rankings.length === 0 ? (
        <p className="max-w-md text-muted-foreground">{t("Nothing in common yet. As soon as two members rank the same album or playlist, its ranking is here.")}</p>
      ) : (
        <ul ref={row} className={CARDS}>
          {rankings.slice(0, ON_PAGE).map((music) => (
            <PodiumCard key={`${music.kind} ${music.deezer_id}`} code={code} music={music} podium={podiumOf(music)} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** A ranking of the group: its first three songs, and who made it. As high before they are known. */
function PodiumCard({ code, music, podium }: { code: string; music: GroupRanked; podium: GroupPodium | undefined }) {
  return (
    <li className={cn(CARD, "transition hover:brightness-115")}>
      <Halo src={thumbnail(music.picture_med)} opacity={0.45} className="-z-10 saturate-150" />
      <div className="flex items-center gap-3.5">
        <Cover src={music.picture_med} className="size-16 shrink-0" />
        <div className="min-w-0">
          <Link to={groupMusicPath(code, music)} className="block truncate text-lg leading-snug font-semibold after:absolute after:inset-0 after:rounded-3xl">
            {music.title}
          </Link>
          <p className="truncate text-sm text-foreground/75">{music.artist ?? t("Playlist")}</p>
        </div>
      </div>
      <ol className="mt-3.5">
        {[0, 1, 2].map((i) => (
          <li key={i} className={cn("flex h-7 items-center gap-3", i === 0 && "font-bold")}>
            <span className={cn("w-3 shrink-0 tabular-nums", i > 0 && "text-foreground/60")}>{i + 1}</span>
            <span className="truncate">{podium?.tracks[i]?.title}</span>
          </li>
        ))}
      </ol>
      <Voices podium={podium} nb={music.nb_people} />
    </li>
  );
}

function Voices({ podium, nb }: { podium: GroupPodium | undefined; nb: number }) {
  return (
    <div className="mt-3 h-8 first:mt-0">
      <span className="sr-only">{plural(nb, "member")}</span>
      <span aria-hidden>{podium && <AvatarStack people={podium.people} nb={nb} />}</span>
    </div>
  );
}

/** Who wins. It keeps its place until it is known. */
const FirstSong = ({ podium }: { podium: GroupPodium | undefined }) => <p className="truncate text-sm leading-snug text-muted-foreground">{podium?.tracks[0] ? `1. ${podium.tracks[0].title}` : "\u00a0"}</p>;

/** Everything that at least two members rank, the most shared first. */
export function GroupRankingsPage() {
  const { code = "" } = useParams();
  const { data: group, error, refetch } = useQuery(groupQuery(code));
  if (isGone(error)) return <GroupGone />;
  if (error && !group) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!group) return <Skeleton className="h-72 rounded-3xl" />;
  return (
    <>
      <title>{t("{page} · Choosy", { page: t("Rankings") })}</title>
      <BackToGroup group={group} />
      <h1 className="mb-3 text-3xl sm:text-4xl">{t("Rankings")}</h1>
      <AllRankings group={group} />
    </>
  );
}

const oneOf = <T extends string>(value: string | null, among: object) => (value !== null && value in among ? (value as T) : null);

/** Looked over as my own music. What is chosen is in the address, so that Back finds it again. */
function AllRankings({ group: { code, rankings } }: { group: Group }) {
  const [params, setParams] = useSearchParams();
  const view = usePreference("groupView");
  const podiumOf = useGroupPodiums(code);
  const order = oneOf<GroupOrder>(params.get("sort"), GROUP_ORDERS) ?? "shared";
  const part = oneOf<GroupPart>(params.get("part"), GROUP_PARTS);
  const kinds = byKind(rankings).map(({ title, items }) => ({ title, value: items[0]!.kind, items }));
  const { value: kind, items: ofKind = [] } = kinds.find((k) => k.value === params.get("kind")) ?? kinds[0] ?? {};
  const list = listedOf(ofKind, { order, part, kind: null });
  const asked = (change: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(change)) {
      if (value === null) next.delete(name);
      else next.set(name, value);
    }
    return next;
  };
  const show = (change: Record<string, string | null>) => setParams(asked(change), { replace: true, preventScrollReset: true });
  const parts = Object.keys(GROUP_PARTS) as GroupPart[];
  const partItems = [null, ...parts].map((value) => (
    <MenuItem key={value} onClick={() => show({ part: value })} className={cn("justify-between gap-6", value === part && "bg-foreground/8")}>
      {value ? t(GROUP_PARTS[value].label) : t("Everything")}
      <span className="text-muted-foreground tabular-nums">{value ? ofKind.filter(GROUP_PARTS[value].has).length : ofKind.length}</span>
    </MenuItem>
  ));
  const orderItems = (Object.keys(GROUP_ORDERS) as GroupOrder[]).map((value) => (
    <MenuItem key={value} onClick={() => show({ sort: value })} className={cn(value === order && "bg-foreground/8")}>
      {t(GROUP_ORDERS[value].label)}
    </MenuItem>
  ));
  return (
    <>
      <div className="mb-4 flex items-center gap-4">
        {kinds.length > 1 && (
          <Tabs label={t("Kind")} className="mb-0 min-w-0">
            {kinds.map(({ value, title, items }) => (
              <Tab key={value} to={{ search: String(asked({ kind: value })) }} active={value === kind}>
                {title} <span className="ml-0.5 text-sm font-medium tabular-nums opacity-60">{listedOf(items, { order, part, kind: null }).length}</span>
              </Tab>
            ))}
          </Tabs>
        )}
        <ListTools
          name="groupView"
          filter={{ label: part ? t(GROUP_PARTS[part].label) : t("Everything"), isOn: part !== null, items: partItems }}
          sort={{ label: <>{t(GROUP_ORDERS[order].label)} <ChevronDownIcon /></>, items: orderItems }}
        />
      </div>
      {list.length === 0 && <p className="py-12 text-center text-muted-foreground">{t("Nothing here.")}</p>}
      {view === "covers" ? (
        <ul className={COVERS}>
          {list.map((music) => (
            <li key={`${music.kind} ${music.deezer_id}`} className="group relative min-w-0">
              <Cover src={music.picture_med} className="w-full transition group-hover:brightness-115" />
              <Link to={groupMusicPath(code, music)} data-tip={music.title} className="mt-2.5 block truncate font-semibold after:absolute after:inset-0">
                {music.title}
              </Link>
              <FirstSong podium={podiumOf(music)} />
            </li>
          ))}
        </ul>
      ) : (
        <ul>
          {list.map((music) => (
            <li key={`${music.kind} ${music.deezer_id}`} className="relative flex items-center gap-3 rounded-xl px-2 py-1 transition-colors hover:bg-foreground/5">
              <Cover src={thumbnail(music.picture_med)} className="size-10 rounded-lg" />
              <div className="min-w-0 flex-1">
                <Link to={groupMusicPath(code, music)} className="block truncate leading-snug font-medium after:absolute after:inset-0 after:rounded-xl">
                  {music.title}
                </Link>
                <FirstSong podium={podiumOf(music)} />
              </div>
              <div className="shrink-0">
                <Voices podium={podiumOf(music)} nb={music.nb_people} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** To the group, or to all its rankings for someone who comes from there. */
function BackToGroup({ group: { code, name } }: { group: Group }) {
  const [fromAll] = useState(() => isBefore(groupRankingsPath(code)));
  return (
    <BackLink
      to={fromAll ? groupRankingsPath(code) : groupPagePath(code)}
      className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon className="size-4" /> {fromAll ? t("Rankings") : name}
    </BackLink>
  );
}

/** One of those rankings, on its own page. */
export function GroupMusicPage() {
  const { code = "", kind, deezerId } = useParams();
  const { data: group, error, refetch } = useQuery(groupQuery(code));
  if (isGone(error)) return <GroupGone />;
  if (error && !group) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!group) return <Skeleton className="h-72 rounded-3xl" />;
  const music = group.rankings.find((m) => m.kind === kind && m.deezer_id === Number(deezerId));
  // Too few of them rank it now.
  if (!music) return <Navigate to={groupPagePath(code)} replace />;
  return (
    <>
      <title>{t("{page} · Choosy", { page: t("{title}, by {name}", { title: music.title, name: group.name }) })}</title>
      <header className="relative isolate pt-5 pb-8 lg:pt-0">
        <div className="pointer-events-none absolute inset-x-[-50vw] -top-8 -bottom-10 -z-10 overflow-hidden mask-b-from-20%" aria-hidden>
          <Halo src={thumbnail(music.picture_med)} opacity={0.25} className="scale-150 saturate-150" />
        </div>
        <BackToGroup group={group} />
        <div className="flex items-center gap-5 sm:gap-7">
          <Cover src={music.picture_big ?? music.picture_med} className="w-28 shrink-0 sm:w-36" />
          <div className="min-w-0">
            <h1 className="text-2xl leading-[1.1] wrap-break-word sm:text-4xl">{music.title}</h1>
            {music.artist && <p className="mt-2 font-semibold">{music.artist}</p>}
          </div>
        </div>
      </header>
      <MusicTogether group={group} music={music} path={groupMusicPath(code, music)} />
    </>
  );
}

function MusicTogether({ group, music, path }: { group: Group; music: GroupMusic; path: string }) {
  const { data: playlists } = useQuery(playlistsQuery);
  const [corner, setCorner] = useState<HTMLElement | null>(null);
  const mine = playlists?.find((p) => p.role === "owner" && p.kind === music.kind && p.deezer_id === music.deezer_id);
  const subject = { music, mine };
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <ToMine music={music} mine={mine} path={path} />
        <DeezerButton kind={music.kind} deezer_id={music.deezer_id} size="md" />
        <div ref={setCorner} className="ml-auto empty:hidden" />
      </div>
      <GroupTogether code={group.code} name={group.name} subject={subject} title={music.title} path={path} corner={corner} />
    </>
  );
}

/** What I do for this ranking: my duels. */
function ToMine({ music, mine, path }: { music: GroupMusic; mine: Playlist | undefined; path: string }) {
  const navigate = useNavigate();
  const { start, isStarting } = useStartRanking(music, ({ playlist_id }) => void navigate(`/playlists/${playlist_id}/duel`, { state: { from: path } }));
  if (!mine)
    return (
      <Button busy={isStarting} onClick={start}>
        <DuelIcon className="size-6" /> {t("Rank it too")}
      </Button>
    );
  return (
    <>
      <Link to={`/playlists/${mine.playlist_id}/duel`} state={{ from: path }} viewTransition className={buttonVariants()}>
        <DuelIcon className="size-6" /> {t("Rank")}
      </Link>
      <Link to={`/playlists/${mine.playlist_id}`} className={buttonVariants({ variant: "secondary" })}>
        {t("Your ranking")}
      </Link>
    </>
  );
}

/** Where the link of a group leads: its page for someone signed in, an invitation for the others. */
export function JoinPage() {
  const { code = "" } = useParams();
  const signedIn = useIsSignedIn();
  const navigate = useNavigate();
  const { data: group, error, refetch } = useQuery({ ...groupPreviewQuery(code), enabled: !signedIn });
  const [signingIn, setSigningIn] = useState(false);
  const [draft, setDraft] = useState({ email: "", password: "" });
  useEffect(() => void loadApp().catch(() => {}), []);
  const join = useMutation({
    mutationFn: async () => {
      const joined = await api.joinGroupAsGuest(code);
      session.set(joined.access_token);
      return joined;
    },
    onSuccess: ({ playlist_id }) => {
      if (playlist_id) void navigate(`/playlists/${playlist_id}/duel`, { state: { from: groupPagePath(code) }, viewTransition: true });
      else void navigate(groupPagePath(code));
    },
    onError: (failure) => toast.error(failure.message),
  });
  if (signedIn && !join.isPending && !join.isSuccess) return <Navigate to={groupPagePath(code)} replace />;
  if (isGone(error)) return <InviteFrame><GroupGone /></InviteFrame>;
  if (error && !group) return <InviteFrame><ErrorState error={error} onRetry={() => void refetch()} /></InviteFrame>;
  if (!group) return <InviteFrame />;
  const { music, name, people, nb_people: nbPeople } = group;
  return (
    <InviteFrame cover={music?.picture_med}>
      <title>{t("{page} · Choosy", { page: name })}</title>
      <div className="flex w-full max-w-md animate-in flex-col items-center text-center duration-500 ease-out-soft fade-in slide-in-from-bottom-4">
        {music ? <Cover src={music.picture_big ?? music.picture_med} className="w-44 shadow-2xl sm:w-56" /> : <AvatarCircle people={people} className="size-28" />}
        <ul className="mt-6 flex -space-x-2" aria-label={t("Members")}>
          {people.map((person) => (
            <li key={person.user_id} className="rounded-full ring-2 ring-page">
              <Avatar person={person} className="size-9" />
            </li>
          ))}
        </ul>
        <h1 className="mt-4 text-3xl leading-[1.1] wrap-break-word sm:text-5xl">{music ? t("Rank {title} with {name}", { title: music.title, name }) : t("Join {name}", { name })}</h1>
        <p className="mt-4 text-balance text-muted-foreground">
          {t("{members}. Pick your favourites two songs at a time, and your duels count in the ranking of the group.", { members: plural(nbPeople, "member") })}
        </p>
        {signingIn ? (
          <section aria-label={t("Sign in")} className="mt-8 w-full text-left">
            <SignInForm
              draft={draft}
              onDraftChange={setDraft}
              onLeave={() => setSigningIn(false)}
              buttons={({ label, busy, back }) => (
                <div className="mt-5 flex flex-col gap-2">
                  <Button type="submit" size="lg" busy={busy}>{label}</Button>
                  <Button variant="ghost" onClick={back ?? undefined} disabled={busy}>{t("Back")}</Button>
                </div>
              )}
            />
          </section>
        ) : (
          <div className="mt-8 flex w-full flex-col gap-2">
            <Button size="lg" busy={join.isPending} disabled={group.is_full} onClick={() => join.mutate()}>
              {group.is_full ? t("This group is full") : music ? t("Start") : t("Join")}
            </Button>
            <Button variant="ghost" onClick={() => setSigningIn(true)} disabled={join.isPending}>
              {t("I have an account")}
            </Button>
          </div>
        )}
      </div>
    </InviteFrame>
  );
}
