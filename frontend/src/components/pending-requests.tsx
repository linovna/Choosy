import { cn } from "@/lib/cn";
import { plural } from "@choosy/shared/format";
import { usePendingRequests } from "@choosy/shared/queries";

/** Friend requests wait for an answer. A dot, as they are in sight one press further. */
export function PendingRequests({ className }: { className?: string }) {
  const count = usePendingRequests();
  if (count === 0) return null;
  return <span role="img" aria-label={plural(count, "friend request")} className={cn("size-2 shrink-0 rounded-full bg-primary", className)} />;
}
