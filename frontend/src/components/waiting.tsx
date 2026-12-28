import { useLocation, useNavigate } from "react-router";
import { namesOf, plural, tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { useGroupInvites, useInviteNews, useWaiting } from "@choosy/shared/queries";
import { sayNewSkins, useNewSkins } from "@choosy/shared/wardrobe";
import { Avatar } from "@/components/avatar";
import { MenuItem } from "@/components/ui/menu";
import { cn } from "@/lib/cn";
import { groupPath } from "@/lib/invites";

/** Someone waits for me: a red dot, with how many from two on. Nothing at zero. */
function Waiting({ count, label, className }: { count: number; label: string; className?: string }) {
  if (count === 0) return null;
  return (
    <span
      role="img"
      aria-label={label}
      className={cn(
        "shrink-0 rounded-full bg-waits",
        count === 1 ? "size-2.5" : "grid h-4.5 min-w-4.5 place-items-center px-1 text-[11px] leading-none font-bold text-foreground tabular-nums",
        className,
      )}
    >
      {count > 1 && (count > 9 ? "9+" : count)}
    </span>
  );
}

/** Something to discover, and nobody waits: a dot of another colour, never a number. */
export function NewDot({ label = t("New"), className }: { label?: string; className?: string }) {
  return <span role="img" aria-label={label} className={cn("inline-block size-2.5 shrink-0 rounded-full bg-primary", className)} />;
}

/** Next to the way to the collection, until the skins just won are seen there. */
export function NewInCollection({ className }: { className?: string }) {
  const { names } = useNewSkins({ isOnlyTold: true });
  return names.length > 0 && <NewDot label={sayNewSkins(names)} className={className} />;
}

/** Everything that waits, on the account button of small screens: its menu says where. Someone goes before a skin. */
export function AllWaiting({ className }: { className?: string }) {
  const { answers, people } = useWaiting() ?? { answers: 0, people: 0 };
  if (answers + people === 0) return <NewInCollection className={className} />;
  return <Waiting count={answers + people} label={tn(answers + people, "{n} waiting for you", "{n} waiting for you")} className={className} />;
}

/** On large screens, next to the way to Home, which shows who answered my links. On Home itself, they are in sight. */
export function WaitingAtHome({ className }: { className?: string }) {
  const { answers } = useWaiting() ?? { answers: 0 };
  const { pathname } = useLocation();
  return <Waiting count={pathname === "/" ? 0 : answers} label={plural(answers, "new answer")} className={className} />;
}

/** Next to the way to my friends: their requests, the groups they invite me to, and the albums they ask me to rank. */
export function WaitingAtFriends({ className }: { className?: string }) {
  const { people } = useWaiting() ?? { people: 0 };
  return <Waiting count={people} label={tn(people, "{n} from your friends", "{n} from your friends")} className={className} />;
}

/** The same without the groups, which are in sight on every tab of that page. */
export function WaitingToAdd({ className }: { className?: string }) {
  const { people } = useWaiting() ?? { people: 0 };
  const count = people - (useGroupInvites()?.length ?? 0);
  return <Waiting count={Math.max(count, 0)} label={tn(count, "{n} from your friends", "{n} from your friends")} className={className} />;
}

/** More would push the rest of the menu away: the next ones come as these are seen. */
const ROWS = 3;

/** First in the account menu: who answered my links, each leading straight to how much we agree. */
export function WaitingRows() {
  const navigate = useNavigate();
  return useInviteNews()
    .slice(0, ROWS)
    .map(({ token, people }) => (
      <MenuItem key={token} onClick={() => void navigate(groupPath(token))}>
        <Avatar person={people[0]!} className="size-4 shrink-0" />
        <span className="max-w-52 truncate">{tn(people.length, "{names} answered you", "{names} answered you", { names: namesOf(people.map(({ username }) => username)) })}</span>
        <Waiting count={people.length} label={t("New")} className="ml-auto" />
      </MenuItem>
    ));
}
