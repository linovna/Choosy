import { ChevronRightIcon } from "lucide-react";
import { Link } from "react-router";
import { Avatar } from "@/components/avatar";
import { Cover } from "@/components/cover";
import type { InviteNews } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { namesOf } from "@choosy/shared/format";
import { groupPath } from "@/lib/invites";
import { useInviteNews } from "@choosy/shared/queries";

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
        <span className="block truncate font-semibold">{namesOf(people.map((p) => p.username))} answered you</span>
        <span className="block truncate text-sm text-foreground/75">Do you agree on {title}?</span>
      </span>
      <Cover src={picture_med} className="size-10 rounded-lg" />
      <ChevronRightIcon className="size-5 shrink-0 text-foreground/75" aria-hidden />
    </Link>
  );
}

/** Next to the way to Home, where `NewAnswers` is. */
export function NewAnswersDot({ className }: { className?: string }) {
  const news = useInviteNews();
  if (news.length === 0) return null;
  return <span role="img" aria-label="New answers" className={cn("size-2 shrink-0 rounded-full bg-primary", className)} />;
}
