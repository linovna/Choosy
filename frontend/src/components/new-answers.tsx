import { ChevronRightIcon, XIcon } from "lucide-react";
import { Link } from "react-router";
import { Avatar } from "@/components/avatar";
import { Cover } from "@/components/cover";
import { api, type AskReceived, type InviteNews, type Playlist } from "@choosy/shared/api";
import { namesOf, tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { groupPath, invitePath } from "@/lib/invites";
import { useAsks, useAsksMutation } from "@choosy/shared/queries";

/** Friends ranked what I sent them: leads to how much we agree, until I look. The score is for that page to tell. */
export function NewAnswers({ latest: { people, token, title, picture_med } }: { latest: InviteNews }) {
  return (
    <Link
      to={groupPath(token)}
      className="flex w-full items-center gap-3 rounded-2xl bg-primary/20 p-3 transition-colors hover:bg-primary/30 sm:gap-4 sm:px-4"
    >
      <span className="flex shrink-0 -space-x-3">
        {people.slice(0, 3).map((person) => (
          <Avatar key={person.user_id} person={person} className="size-10" />
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{tn(people.length, "{names} answered you", "{names} answered you", { names: namesOf(people.map((p) => p.username)) })}</span>
        <span className="block truncate text-sm text-foreground/75">{t("Do you agree on {title}?", { title })}</span>
      </span>
      <Cover src={picture_med} className="size-10 rounded-lg" />
      <ChevronRightIcon className="size-5 shrink-0 text-foreground/75" aria-hidden />
    </Link>
  );
}

/** On the page of a music that a friend asks me to rank. */
export function AskedHere({ music: { kind, deezer_id } }: { music: Pick<Playlist, "kind" | "deezer_id"> }) {
  const ask = useAsks()?.received.find((a) => a.kind === kind && a.deezer_id === deezer_id);
  return ask ? <div className="mb-5"><NewAsk latest={ask} /></div> : null;
}

/** A friend asks me to rank an album: their link answers. Putting it away tells them nothing. */
export function NewAsk({ latest: { sender, token, title, artist, picture_med } }: { latest: AskReceived }) {
  const away = useAsksMutation(api.putAskAway);
  return (
    <div className="flex items-center rounded-2xl bg-primary/20 transition-colors hover:bg-primary/30">
      <Link to={invitePath(token)} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-3 sm:gap-4 sm:pl-4">
        <Avatar person={sender} className="size-10 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{t("{name} asks you to rank", { name: sender.username })}</span>
          <span className="block truncate text-sm text-foreground/75">{artist ? `${title}, ${artist}` : title}</span>
        </span>
        <Cover src={picture_med} className="size-10 rounded-lg" />
      </Link>
      <button
        type="button"
        aria-label={t("Not now, {title}", { title })}
        disabled={away.isPending}
        onClick={() => away.mutate(token)}
        className="mr-1 grid size-10 shrink-0 place-items-center rounded-full text-foreground/75 hover:text-foreground sm:mr-2"
      >
        <XIcon className="size-5" aria-hidden />
      </button>
    </div>
  );
}
