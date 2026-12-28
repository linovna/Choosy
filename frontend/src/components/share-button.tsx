import { useQuery } from "@tanstack/react-query";
import { ImageIcon, LinkIcon, MessageCircleHeartIcon, PlusIcon, ShareIcon, UsersIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { AvatarCircle } from "@/components/avatar";
import { Cover } from "@/components/cover";
import { FriendPicker, useClosestFriends } from "@/components/friend-picker";
import { GroupForm, GroupPeople } from "@/components/groups";
import { Skeleton } from "@/components/feedback";
import { QuietRow } from "@/components/quiet-row";
import { SendButton } from "@/components/send-button";
import { t } from "@choosy/shared/i18n";
import { storiesOf } from "@choosy/shared/ranking-stories";
import { useWeeklyAlbum } from "@choosy/shared/weekly-album";
import { StoryView } from "@/components/story-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, ErrorText } from "@/components/ui/dialog";
import { SwitchField } from "@/components/ui/switch";
import { api, type GroupCard, type InviteAsks, type Person, type Playlist } from "@choosy/shared/api";
import { plural, tn } from "@choosy/shared/format";
import { chosenNames } from "@choosy/shared/groups";
import { groupPath, hasShareMenu, invitePath, inviteText, inviteUrl } from "@/lib/invites";
import { dressOf } from "@choosy/shared/trophies/skins";
import { friendRankingsQuery, groupsProposedQuery, groupsQuery, inviteLinkQuery, tracksQuery, useAsks, useAsksMutation, useGroupMutation, useMe } from "@choosy/shared/queries";
import { useStoryLink } from "@/lib/ranking-stories";

interface ShareButtonProps {
  /** One that I rank. */
  playlist: Playlist;
  /** Says that mine is sent, when the page shows the ranking of someone else. */
  title?: string;
  onSignUp: () => void;
}

/** Sends my ranking to a friend. */
export function ShareButton({ playlist, title, onSignUp }: ShareButtonProps) {
  const [open, setOpen] = useState(false);
  const { data: me } = useMe();
  if (!me) return null;

  return (
    <>
      {/* The icon alone: everyone knows it, and "Rank" is what matters there. */}
      <Button variant="secondary" size="lg" aria-label={t("Share")} data-tip={t("Share")} onClick={() => setOpen(true)} className="w-12 px-0">
        <ShareIcon />
      </Button>
      {me.is_guest ? (
        <GuestDialog playlist={playlist} open={open} onOpenChange={setOpen} title={title} onSignUp={onSignUp} />
      ) : (
        <ShareDialog playlist={playlist} title={title} open={open} onOpenChange={setOpen} />
      )}
    </>
  );
}

/** A link needs an account behind it, an image does not. */
function GuestDialog({ playlist, title, open, onOpenChange, onSignUp }: ShareDialogProps & { onSignUp: () => void }) {
  const [making, setMaking] = useState(false);
  const change = (isOpen: boolean) => {
    onOpenChange(isOpen);
    if (isOpen) setMaking(false);
  };
  if (making)
    return (
      <Dialog open={open} onOpenChange={change} title={t("Your story")} onBack={() => setMaking(false)}>
        <RankingStory playlist={playlist} />
      </Dialog>
    );
  return (
    <Dialog open={open} onOpenChange={change} title={title ?? t("Share")} description={t("Your friends rank the same music, then you see how much you agree. It takes an account, so that your ranking is still there when they answer.")}>
      <Button
        size="lg"
        onClick={() => {
          onOpenChange(false);
          onSignUp();
        }}
      >
        {t("Create an account")}
      </Button>
      <div className="-mb-3 border-t pt-3">
        <QuietRow onClick={() => setMaking(true)} icon={<ImageIcon />} title={t("Make a story")} detail={t("Your top as an image")} />
      </div>
    </Dialog>
  );
}

/** At the end of a dose. A phone has the icon only: it leaves the room to the duel. */
export function OpenShare({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="secondary" size="lg" onClick={onClick} className="max-sm:w-12 max-sm:px-0">
      <ShareIcon /> <span className="max-sm:sr-only">{t("Share")}</span>
    </Button>
  );
}

interface ShareDialogProps {
  playlist: Playlist;
  title?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type View = "who" | "link" | "story" | "groups" | "people" | "name";

/** Asks friends to rank it too, in the app; or a link, a group, a story. Opened again, it starts afresh. */
export function ShareDialog({ playlist, title = t("Who else should rank it?"), open, onOpenChange }: ShareDialogProps) {
  // The views opened one from the other: the arrow goes back along them.
  const [views, setViews] = useState<View[]>(["who"]);
  const [chosen, setChosen] = useState<Person[]>([]);
  const friends = useClosestFriends(open);
  const { data: groups } = useQuery({ ...groupsQuery, enabled: open });
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setViews(["who"]);
      setChosen([]);
    }
  }
  const go = (view: View) => setViews([...views, view]);
  const close = () => onOpenChange(false);
  // Without a friend to choose, a group starts with its name.
  const newGroup = () => go(friends?.length ? "people" : "name");
  const { title: name, body } = {
    who: () => ({
      title,
      body: (
        <Who
          playlist={playlist}
          friends={friends}
          chosen={chosen}
          onChange={setChosen}
          onLeave={close}
          onGroup={() => go("name")}
          ways={{ link: () => go("link"), group: () => (groups?.length ? go("groups") : newGroup()), story: () => go("story") }}
        />
      ),
    }),
    link: () => ({ title: t("Send a link"), body: <SendLink playlist={playlist} /> }),
    story: () => ({ title: t("Your story"), body: <RankingStory playlist={playlist} /> }),
    groups: () => ({ title: t("Which group should rank it?"), body: <ToGroups playlist={playlist} groups={groups ?? []} onNew={newGroup} /> }),
    people: () => ({ title: t("Who is in the group?"), body: <GroupPeople friends={friends ?? []} chosen={chosen} onChange={setChosen} onNext={() => go("name")} /> }),
    name: () => ({ title: t("Name of the group"), body: <GroupForm people={chosen} about={playlist} onDone={close} /> }),
  }[views.at(-1)!]();
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={name} onBack={views.length > 1 ? () => setViews(views.slice(0, -1)) : undefined}>
      {body}
    </Dialog>
  );
}

interface WhoProps {
  playlist: Playlist;
  friends: Person[] | undefined;
  chosen: Person[];
  onChange: (chosen: Person[]) => void;
  onLeave: () => void;
  onGroup: () => void;
  ways: Record<"link" | "group" | "story", () => void>;
}

/** My friends. What can be done follows who is chosen; nobody yet: the other ways. */
function Who({ playlist, friends, chosen, onChange, onLeave, onGroup, ways }: WhoProps) {
  const { playlist_id: id, kind, deezer_id } = playlist;
  // Asked for as soon as the window opens: a phone only opens its share menu right after the touch.
  const { data: link, error } = useQuery(inviteLinkQuery(id, true));
  const { data: rankings } = useQuery(friendRankingsQuery(kind, deezer_id));
  const asks = useAsks();
  const ask = useAsksMutation(async (people: Person[]) => {
    let all: InviteAsks | undefined;
    for (const { user_id } of people) all = await api.askToRank(id, user_id);
    return all!;
  });
  const takeBack = useAsksMutation((userId: number) => api.takeBackAsk(id, userId));
  const done = { onError: (failure: Error) => toast.error(failure.message), onSuccess: () => onChange([]) };
  const theirs = (friend: Person) => {
    const ranking = rankings?.find((r) => r.user_id === friend.user_id);
    if (ranking) return `/playlists/${ranking.playlist_id}`;
    return link?.answers.some((p) => p.user_id === friend.user_id) ? `${invitePath(link.token)}?with=${friend.user_id}` : undefined;
  };
  const wasAsked = (friend: Person) => asks?.sent.some((a) => a.playlist_id === id && a.user_id === friend.user_id) ?? false;
  const toAsk = chosen.filter((friend) => !theirs(friend) && !wasAsked(friend));
  const askThem = (
    <Button size="lg" busy={ask.isPending} disabled={!asks || !rankings} onClick={() => ask.mutate(toAsk, done)}>
      {chosen.length > 1 && toAsk.length === chosen.length ? t("Ask") : t("Ask {names}", { names: chosenNames(toAsk) })}
    </Button>
  );
  const [one] = chosen;
  const path = one && theirs(one);
  return (
    <>
      {error ? <p className="text-sm text-muted-foreground">{error.message}.</p> : <AnswersRow playlist={playlist} />}
      {!error && friends && friends.length > 0 && <FriendPicker friends={friends} chosen={chosen} onChange={onChange} stateOf={(friend) => (theirs(friend) ? t("Ranked it") : wasAsked(friend) ? t("Asked") : undefined)} />}
      {/* As high whatever it holds: the faces do not move under the pointer. */}
      <div className="grid min-h-24 items-center">
        {!one ? (
          <div className="flex justify-around">
            {!error && <Way icon={<LinkIcon />} title={t("Link // a way to share")} onClick={ways.link} />}
            <Way icon={<UsersIcon />} title={t("Group // a way to share")} onClick={ways.group} />
            <Way icon={<ImageIcon />} title={t("Story // a way to share")} onClick={ways.story} />
          </div>
        ) : chosen.length > 1 ? (
          <div className="grid auto-cols-fr grid-flow-col gap-2">
            <Button size="lg" variant={toAsk.length > 0 ? "secondary" : "primary"} onClick={onGroup}>
              {t("As a group")}
            </Button>
            {toAsk.length > 0 && askThem}
          </div>
        ) : path ? (
          <Link to={path} onClick={onLeave} className={buttonVariants({ size: "lg" })}>
            {t("See their ranking")}
          </Link>
        ) : wasAsked(one) ? (
          <Button size="lg" variant="secondary" busy={takeBack.isPending} onClick={() => takeBack.mutate(one.user_id, done)}>
            {t("Take back what you asked")}
          </Button>
        ) : (
          askThem
        )}
      </div>
    </>
  );
}

function Way({ icon, title, onClick }: { icon: ReactNode; title: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="group flex w-20 flex-col items-center gap-2 text-sm font-medium">
      <span className="grid size-14 place-items-center rounded-full bg-elevated transition group-hover:brightness-125 [&>svg]:size-6" aria-hidden>
        {icon}
      </span>
      {title}
    </button>
  );
}

/** For anyone: they need no account to answer. */
function SendLink({ playlist }: { playlist: Playlist }) {
  const [befriends, setBefriends] = useState(true);
  const { data: link, error } = useQuery(inviteLinkQuery(playlist.playlist_id, befriends));
  return (
    <>
      <div className="flex items-center gap-4">
        <Cover src={playlist.picture_med} className="w-16 shrink-0" />
        <div className="min-w-0">
          <p className="truncate font-semibold">{playlist.title}</p>
          <p className="text-sm text-muted-foreground">{error ? `${error.message}.` : t("No account needed to answer")}</p>
        </div>
      </div>
      <SwitchField label={t("Offer to be friends")} description={t("Whoever opens the link can add you as a friend.")} checked={befriends} onCheckedChange={setBefriends} />
      {/* Another link for another choice: the one copied before is no longer the right one. */}
      <SendButton
        key={String(befriends)}
        size="lg"
        copied={t("Link copied")}
        icon={hasShareMenu() ? <ShareIcon /> : <LinkIcon />}
        message={link ? { text: inviteText(playlist), url: inviteUrl(link.token) } : null}
      >
        {hasShareMenu() ? t("Send") : t("Copy the link")}
      </SendButton>
    </>
  );
}

/** My groups: one touch proposes it. Then a new one, which starts with it. */
function ToGroups({ playlist: { kind, deezer_id, playlist_id }, groups, onNew }: { playlist: Playlist; groups: GroupCard[]; onNew: () => void }) {
  const { data: codes } = useQuery(groupsProposedQuery(kind, deezer_id));
  const propose = useGroupMutation((code: string) => api.proposeToGroup(code, { playlist_id }));
  const row = "-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors hover:not-disabled:bg-foreground/10";
  return (
    <ul className="-my-1 -mr-6 max-h-[60dvh] overflow-y-auto pr-6 pl-3 -ml-3">
      {groups.map(({ code, name, people, nb_people }) => {
        const isProposed = codes?.includes(code) ?? false;
        return (
          <li key={code}>
            <button type="button" disabled={!codes || isProposed || propose.isPending} onClick={() => propose.mutate(code, { onError: (error) => toast.error(error.message) })} className={row}>
              <AvatarCircle people={people} className="size-12" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{name}</span>
                <span className="block truncate text-sm text-muted-foreground">{plural(nb_people, "member")}</span>
              </span>
              {isProposed && <span className="text-sm text-muted-foreground">{t("Proposed")}</span>}
            </button>
          </li>
        );
      })}
      <li>
        <button type="button" onClick={onNew} className={row}>
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-elevated" aria-hidden>
            <PlusIcon className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{t("New group")}</span>
            <span className="block truncate text-sm text-muted-foreground">{t("With your friends")}</span>
          </span>
        </button>
      </li>
    </ul>
  );
}

/** Who answered my link, once someone did. */
function AnswersRow({ playlist }: { playlist: Playlist }) {
  const { data: link } = useQuery(inviteLinkQuery(playlist.playlist_id, true));
  if (!link || link.answers.length === 0) return null;
  const { answers, token } = link;
  return (
    <QuietRow
      to={groupPath(token)}
      icon={<MessageCircleHeartIcon />}
      people={answers}
      title={answers.length === 1 ? t("{name} answered", { name: answers[0]!.username }) : tn(answers.length, "{n} friend answered", "{n} friends answered")}
      detail={t("Who agrees with you?")}
    />
  );
}

/** Mounted once asked for: the tracks are not always there yet. */
function RankingStory({ playlist }: { playlist: Playlist }) {
  const { data: me } = useMe();
  const { data: tracks, error } = useQuery(tracksQuery(playlist.playlist_id));
  const { album: weekly } = useWeeklyAlbum();
  const url = useStoryLink(playlist);
  if (error) return <ErrorText>{error.message}</ErrorText>;
  if (!tracks || !url) return <Skeleton className="mx-auto aspect-9/16 h-[min(52dvh,30rem)] rounded-2xl" />;
  const stories = storiesOf(playlist, tracks, dressOf(playlist, me?.record_skin), weekly);
  if (stories.length === 0) return <p className="text-muted-foreground">{t("Play a few duels first, so that there is something to show.")}</p>;
  return <StoryView stories={stories} url={url} />;
}
