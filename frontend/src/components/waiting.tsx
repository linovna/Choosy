import { useLocation } from "react-router";
import { plural } from "@choosy/shared/format";
import { useAsks, useInviteNews, usePendingRequests } from "@choosy/shared/queries";
import { cn } from "@/lib/cn";

/** Someone waits for me: how many, in red. Nothing at zero. */
function Waiting({ count, label, className }: { count: number; label: string; className?: string }) {
  if (count === 0) return null;
  return (
    <span
      role="img"
      aria-label={label}
      className={cn("grid h-4.5 min-w-4.5 shrink-0 place-items-center rounded-full bg-waits px-1 text-[11px] leading-none font-bold text-foreground tabular-nums", className)}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}

/** Next to the way to Home, which shows who answered my links and what friends ask me. On Home itself, they are in sight. */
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
