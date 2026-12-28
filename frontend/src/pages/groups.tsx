import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeftIcon, EllipsisIcon, LinkIcon, LogOutIcon, PencilIcon, PlusIcon, ShareIcon, ShieldIcon, ShieldOffIcon, Trash2Icon, UserPlusIcon, UsersIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { SignInForm } from "@/components/account-form";
import { Avatar, AvatarCircle } from "@/components/avatar";
import { DuelIcon } from "@/components/brand";
import { Cover } from "@/components/cover";
import { DeezerButton } from "@/components/deezer-button";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback";
import { FriendPicker, useClosestFriends } from "@/components/friend-picker";
import { GroupTogether } from "@/components/friends-together";
import { EditGroupDialog, GroupList, NewGroupDialog } from "@/components/groups";
import { Halo } from "@/components/halo";
import { InviteFrame } from "@/components/invite-frame";
import { NoOne, PeopleLoading } from "@/components/people";
import { PersonRow } from "@/components/person-row";
import { SendButton } from "@/components/send-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { SearchField } from "@/components/ui/search-field";
import { api, ApiError, session, type GroupMusic, type GroupPage as Group, type GroupProposed, type Member, type Person, type Playlist } from "@choosy/shared/api";
import { thumbnail } from "@choosy/shared/cover-size";
import { plural } from "@choosy/shared/format";
import { chosenNames, leavingText, MANAGING, powersOver, proposedLine, roleText } from "@choosy/shared/groups";
import { t } from "@choosy/shared/i18n";
import { groupPreviewQuery, groupQuery, groupsQuery, playlistsQuery, useGroupMutation, useIsSignedIn, useMe } from "@choosy/shared/queries";
import { useToPropose, type ToPropose as Proposable } from "@choosy/shared/to-propose";
import { groupMusicPath, groupPagePath, groupRankingsPath, joinText, joinUrl } from "@/lib/groups";
import { cn } from "@/lib/cn";
import { hasShareMenu } from "@/lib/invites";
import { loadApp } from "@/lib/load-app";
import { useStartRanking } from "@/lib/use-my-album";

/** The groups I am in, under Friends. A guest only joins. */
export function GroupsTab() {
  const { data, error, refetch } = useQuery(groupsQuery);
  const { data: me } = useMe();
  const [making, setMaking] = useState(false);
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <PeopleLoading />;
  const create = me?.is_guest === false && (
    <Button onClick={() => setMaking(true)}>
      <PlusIcon /> {t("New group")}
    </Button>
  );
  return (
    <>
      {data.length === 0 ? (
        <NoOne title={t("Rank as a group")}>
          <p>{t("Flatmates, a team, a class: friends or not, your duels make one ranking.")}</p>
          <div className="mt-6">{create}</div>
        </NoOne>
      ) : (
        <div className="max-w-2xl">
          <div className="mb-4 flex justify-end">{create}</div>
          <GroupList label={t("Your groups")} groups={data} />
        </div>
      )}
      <NewGroupDialog open={making} onOpenChange={setMaking} />
    </>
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

/** A group: what there is to rank together, its rankings, and who is in it. */
export function GroupPage() {
  const { code = "" } = useParams();
  const { data: group, error, refetch } = useQuery(groupQuery(code));
  if (isGone(error)) return <GroupGone />;
  if (error && !group) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!group) return <Skeleton className="h-72 rounded-3xl" />;
  return (
    <>
      <title>{t("{page} · Choosy", { page: group.name })}</title>
      <Head group={group} />
      <div className="grid gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-10">
          <ToRank group={group} />
          <Rankings group={group} />
        </div>
        <Members group={group} />
      </div>
    </>
  );
}

function Head({ group }: { group: Group }) {
  const { name, role, is_full: isFull } = group;
  const join = useGroupMutation(() => api.joinGroup(group.code));
  return (
    <header className="relative isolate pt-5 pb-8 lg:pt-0">
      <div className="pointer-events-none absolute inset-x-[-50vw] -top-8 -bottom-10 -z-10 overflow-hidden mask-b-from-20%" aria-hidden>
        <Halo src={thumbnail((group.proposed[0] ?? group.rankings[0])?.picture_med ?? null)} opacity={0.25} className="scale-150 saturate-150" />
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-5">
        <AvatarCircle people={group.people} className="size-20 sm:size-28" />
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-3xl leading-[1.1] wrap-break-word sm:text-4xl xl:text-[2.75rem]">{name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {group.is_open ? t("{members}, open to everyone", { members: plural(group.nb_people, "member") }) : t("{members}, by invitation", { members: plural(group.nb_people, "member") })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {role === null ? (
            <Button size="lg" busy={join.isPending} disabled={isFull} onClick={() => join.mutate(undefined, { onError: (error) => toast.error(error.message) })}>
              {isFull ? t("This group is full") : t("Join")}
            </Button>
          ) : (
            !isFull && <Invite group={group} />
          )}
          {role !== null && <GroupMenu group={group} />}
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
  const isWaiting = new Set(group.waiting.map((p) => p.user_id));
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
        {others.length > 0 && <FriendPicker friends={others} chosen={chosen} onChange={setChosen} stateOf={(p) => (isWaiting.has(p.user_id) ? t("Invitation sent") : undefined)} isOff={(p) => isWaiting.has(p.user_id)} />}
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
  const hidden = group.nb_people - group.members.length;
  return (
    <section aria-label={t("Members")}>
      <h2 className="mb-3 text-2xl">{t("Members")}</h2>
      <ul>
        {group.members.map((member) => {
          const isMe = member.user_id === me?.user_id;
          const detail = roleText(member, isMe);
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
          // A guest has no profile, and sees that of nobody.
          return member.is_guest || me?.is_guest ? (
            <li key={member.user_id} className="flex items-center gap-3 py-2">
              <Avatar person={member} className="size-10" />
              <span className="min-w-0 flex-1">
                <span className={cn("block truncate font-medium", member.is_guest && "text-muted-foreground")}>{member.username}</span>
                {detail && <span className="block truncate text-sm text-muted-foreground">{detail}</span>}
              </span>
              {more}
            </li>
          ) : (
            <PersonRow key={member.user_id} person={member} detail={detail}>
              {more}
            </PersonRow>
          );
        })}
        {/* They count once they accept. */}
        {group.waiting.map((person) => (
          <li key={person.user_id} className="flex items-center gap-3 py-2">
            <Avatar person={person} className="size-10 opacity-50" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-muted-foreground">{person.username}</span>
              <span className="block truncate text-sm text-muted-foreground">{t("Invitation sent")}</span>
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              busy={takeBack.isPending && takeBack.variables === person.user_id}
              aria-label={t("Take back the invitation of {name}", { name: person.username })}
              onClick={() => takeBack.mutate(person.user_id, { onError: (error) => toast.error(error.message) })}
            >
              <XIcon />
            </Button>
          </li>
        ))}
      </ul>
      {hidden > 0 && <p className="mt-2 text-sm text-muted-foreground">{t("And {others}", { others: plural(hidden, group.role === null ? "private member" : "other") })}</p>}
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
  if (group.role === null || !me) return null;
  // A guest ranks what the others propose.
  const canPropose = !me.is_guest;
  if (group.proposed.length === 0 && !canPropose) return null;
  return (
    <section aria-label={t("Rank together")}>
      <h2 className="mb-3 text-2xl">{t("Rank together")}</h2>
      <ul className="max-w-2xl">
        {group.proposed.map((music) => (
          <Proposed key={`${music.kind} ${music.deezer_id}`} group={group} music={music} mine={playlists?.find((p) => p.role === "owner" && p.kind === music.kind && p.deezer_id === music.deezer_id)} />
        ))}
        {canPropose && (
          <li>
            <button type="button" onClick={() => setProposing(true)} className="-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-4 rounded-2xl px-3 py-2 text-left font-medium transition-colors hover:bg-foreground/10">
              <span className="grid size-14 shrink-0 place-items-center rounded-cover bg-elevated" aria-hidden>
                <PlusIcon className="size-5" />
              </span>
              {t("Propose an album")}
            </button>
          </li>
        )}
      </ul>
      <Dialog open={proposing} onOpenChange={setProposing} title={t("Propose to {group}", { group: group.name })}>
        {proposing && <ToPropose group={group} onDone={() => setProposing(false)} />}
      </Dialog>
    </section>
  );
}

function Proposed({ group, music, mine }: { group: Group; music: GroupProposed; mine: Playlist | undefined }) {
  const { data: me } = useMe();
  const navigate = useNavigate();
  const from = { state: { from: groupPagePath(group.code) } };
  const { start, isStarting } = useStartRanking(music, ({ playlist_id }) => void navigate(`/playlists/${playlist_id}/duel`, from));
  const withdraw = useGroupMutation(() => api.withdrawFromGroup(group.code, music.kind, music.deezer_id));
  return (
    <li className="flex items-center gap-4 py-2">
      <Cover src={thumbnail(music.picture_med)} className="size-14 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{music.title}</span>
        <span className="block truncate text-sm text-muted-foreground">{proposedLine(music, group, me?.user_id)}</span>
      </span>
      {!music.is_ranked && (
        <Button size="sm" busy={isStarting} aria-label={`${t("Rank it")}, ${music.title}`} onClick={() => (mine ? void navigate(`/playlists/${mine.playlist_id}/duel`, from) : start())}>
          {t("Rank it")}
        </Button>
      )}
      {music.can_remove && (
        <Button
          variant="ghost"
          size="icon-sm"
          busy={withdraw.isPending}
          aria-label={`${t("Stop proposing it")}, ${music.title}`}
          data-tip={t("Stop proposing it")}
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

/** Two rows on a large screen, four on a phone. */
const ON_PAGE = 8;

/** What at least two of them rank: the most shared ones, and the way to the others. */
function Rankings({ group }: { group: Group }) {
  const { code, rankings } = group;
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
        <RankingWall code={code} rankings={rankings.slice(0, ON_PAGE)} />
      )}
    </section>
  );
}

function RankingWall({ code, rankings }: Pick<Group, "code" | "rankings">) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
      {rankings.map((music) => (
        <li key={`${music.kind} ${music.deezer_id}`} className="group relative min-w-0">
          <Cover src={music.picture_big ?? music.picture_med} className="w-full" />
          <Link to={groupMusicPath(code, music)} data-tip={music.title} className="mt-3 block truncate font-semibold after:absolute after:inset-0">
            {music.title}
          </Link>
          <p className="truncate text-sm text-muted-foreground">{t("By {members}", { members: plural(music.nb_people, "member") })}</p>
        </li>
      ))}
    </ul>
  );
}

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
      <h1 className="mb-6 text-3xl sm:text-4xl">{t("Rankings")}</h1>
      <RankingWall code={code} rankings={group.rankings} />
    </>
  );
}

function BackToGroup({ group: { code, name } }: { group: Group }) {
  return (
    <Link to={groupPagePath(code)} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
      <ArrowLeftIcon className="size-4" /> {name}
    </Link>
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
