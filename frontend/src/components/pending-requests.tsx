import { cn } from "@/lib/cn";
import { plural } from "@/lib/format";
import { usePendingRequests } from "@/lib/queries";

/** How many friend requests wait for an answer. */
export function PendingRequests({ className }: { className?: string }) {
  const count = usePendingRequests();
  if (count === 0) return null;
  return (
    <span
      className={cn("grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular-nums", className)}
      aria-label={plural(count, "friend request")}
    >
      {count}
    </span>
  );
}
