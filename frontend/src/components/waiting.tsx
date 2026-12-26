import { useLocation, useNavigate } from "react-router";
import type { Person } from "@choosy/shared/api";
import { namesOf, plural } from "@choosy/shared/format";
import { useAsks, useInviteNews, usePendingRequests, useWaiting } from "@choosy/shared/queries";
import { Avatar } from "@/components/avatar";
import { MenuItem } from "@/components/ui/menu";
import { cn } from "@/lib/cn";
import { groupPath, invitePath } from "@/lib/invites";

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

/** Everything that waits, on the account button of small screens: its menu says where. */
export function AllWaiting({ className }: { className?: string }) {
  const { answers, people } = useWaiting() ?? { answers: 0, people: 0 };
  return <Waiting count={answers + people} label={`${answers + people} waiting for you`} className={className} />;
}

/** On large screens, next to the way to Home, which shows who answered my links and what friends ask me. On Home itself, they are in sight. */
export function WaitingAtHome({ className }: { className?: string }) {
  const answers = useInviteNews().reduce((sum, { people }) => sum + people.length, 0);
  const asks = useAsks()?.received.length ?? 0;
  const { pathname } = useLocation();
  if (pathname === "/") return null;
  const label = [answers > 0 && plural(answers, "new answer"), asks > 0 && plural(asks, "album to rank for a friend", "albums to rank for friends")];
  return <Waiting count={answers + asks} label={label.filter(Boolean).join(", ")} className={className} />;
}

/** Next to the way to the friend requests. */
export function PendingRequests({ className }: { className?: string }) {
  const count = usePendingRequests();
  return <Waiting count={count} label={plural(count, "friend request")} className={className} />;
}

/** More would push the rest of the menu away: the next ones come as these are seen. */
const ROWS = 3;

/** First in the account menu: what Home shows too, each leading straight to it. */
export function WaitingRows() {
  const navigate = useNavigate();
  const answers = useInviteNews().map(({ token, people }) => ({ to: groupPath(token), people, says: "answered you" }));
  const asks = (useAsks()?.received ?? []).map(({ token, sender }) => ({ to: invitePath(token), people: [sender] as Person[], says: "asks you to rank" }));
  return [...answers, ...asks].slice(0, ROWS).map(({ to, people, says }) => (
    <MenuItem key={to} onClick={() => void navigate(to)}>
      <Avatar person={people[0]!} className="size-4 shrink-0" />
      <span className="max-w-52 truncate">
        {namesOf(people.map(({ username }) => username))} {says}
      </span>
      <Waiting count={people.length} label="New" className="ml-auto" />
    </MenuItem>
  ));
}
