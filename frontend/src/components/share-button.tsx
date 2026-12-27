import { useQuery } from "@tanstack/react-query";
import { ImageIcon, LinkIcon, MessageCircleHeartIcon, ShareIcon, UsersIcon } from "lucide-react";
import { useState } from "react";
import { AskFriends } from "@/components/ask-friend";
import { Cover } from "@/components/cover";
import { GroupDialog } from "@/components/groups";
import { Skeleton } from "@/components/feedback";
import { QuietRow } from "@/components/quiet-row";
import { SendButton } from "@/components/send-button";
import { t } from "@choosy/shared/i18n";
import { storiesOf } from "@choosy/shared/ranking-stories";
import { StoryView } from "@/components/story-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, ErrorText } from "@/components/ui/dialog";
import { SwitchField } from "@/components/ui/switch";
import type { Playlist } from "@choosy/shared/api";
import { tn } from "@choosy/shared/format";
import { groupPath, hasShareMenu, inviteText, inviteUrl } from "@/lib/invites";
import { dressOf } from "@choosy/shared/trophies/skins";
import { inviteLinkQuery, tracksQuery, useMe } from "@choosy/shared/queries";
import { useStoryLink } from "@/lib/ranking-stories";

interface ShareButtonProps {
  /** One that I rank. */
  playlist: Playlist;
  /** Says that mine is sent, when the page shows the ranking of someone else. */
  title?: string;
  onSignUp: () => void;
}

/** Sends my ranking to a friend. */
export function ShareButton({ playlist, title = t("Share"), onSignUp }: ShareButtonProps) {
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

/** Send the link to anyone, or ask a friend. */
export function ShareDialog({ playlist, title = t("Share"), open, onOpenChange }: ShareDialogProps) {
  const [view, setView] = useState<"link" | "story">("link");
  const [grouping, setGrouping] = useState(false);
  const onGroup = () => {
    onOpenChange(false);
    setGrouping(true);
  };
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setView("link");
  }
  if (view === "story")
    return (
      <Dialog open={open} onOpenChange={onOpenChange} title={t("Your story")} onBack={() => setView("link")}>
        <RankingStory playlist={playlist} />
      </Dialog>
    );
  return (
    <>
    <GroupDialog open={grouping} onOpenChange={setGrouping} about={playlist} />
    <Dialog open={open} onOpenChange={onOpenChange} title={title}>
      <SendLink playlist={playlist} />
      <AskFriends playlist={playlist} onLeave={() => onOpenChange(false)} />
      <div className="-mb-3 border-t pt-3">
        <AnswersRow playlist={playlist} />
        <QuietRow onClick={onGroup} icon={<UsersIcon />} title={t("Rank it as a group")} detail={t("All your duels make one ranking")} />
        <QuietRow onClick={() => setView("story")} icon={<ImageIcon />} title={t("Make a story")} detail={t("Your top as an image")} />
      </div>
    </Dialog>
    </>
  );
}

/** Asked for as soon as the window opens: a phone only opens its share menu right after the touch. */
function SendLink({ playlist }: { playlist: Playlist }) {
  const [befriends, setBefriends] = useState(true);
  const { data: link, error } = useQuery(inviteLinkQuery(playlist.playlist_id, befriends));
  return (
    <>
      <div className="flex items-center gap-4">
        <Cover src={playlist.picture_med} className="w-24 shrink-0 sm:w-28" />
        <div className="min-w-0">
          <p className="font-display text-2xl leading-tight font-extrabold tracking-tight">{t("Would they agree?")}</p>
          <p className="mt-1.5 text-sm text-muted-foreground">{error ? `${error.message}.` : t("Your friend ranks it too, no account needed. Then you compare.")}</p>
        </div>
      </div>
      {!error && (
        <>
          <SwitchField label={t("Offer to be friends")} checked={befriends} onCheckedChange={setBefriends} />
          {/* Another link for another choice: the one copied before is no longer the right one. */}
          <SendButton
            key={String(befriends)}
            size="lg"
            copied={t("Link copied")}
            icon={hasShareMenu() ? <ShareIcon /> : <LinkIcon />}
            message={link ? { text: inviteText(playlist), url: inviteUrl(link.token) } : null}
          >
            {hasShareMenu() ? t("Send to a friend") : t("Copy the link")}
          </SendButton>
        </>
      )}
    </>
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
  const url = useStoryLink(playlist);
  if (error) return <ErrorText>{error.message}</ErrorText>;
  if (!tracks || !url) return <Skeleton className="mx-auto aspect-9/16 h-[min(52dvh,30rem)] rounded-2xl" />;
  const stories = storiesOf(playlist, tracks, dressOf(playlist, me?.record_skin));
  if (stories.length === 0) return <p className="text-muted-foreground">{t("Play a few duels first, so that there is something to show.")}</p>;
  return <StoryView stories={stories} url={url} />;
}
