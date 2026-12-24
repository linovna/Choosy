import { Link } from "react-router";
import { Avatar } from "@/components/avatar";
import { cn } from "@/lib/cn";
import { plural } from "@choosy/shared/format";
import { groupPath } from "@/lib/invites";
import { useInviteNews } from "@choosy/shared/queries";

/** Friends answered a link of mine: leads to how much we agree, until I look. The score is for that page to tell. */
export function NewAnswers() {
  const [latest] = useInviteNews();
  if (!latest) return null;
  const { people, token } = latest;
  return (
    <Link
      to={groupPath(token)}
      className="inline-flex max-w-full items-center gap-2.5 rounded-full bg-primary/20 py-1.5 pr-4 pl-2 text-sm font-semibold text-primary-text transition-colors hover:bg-primary/30"
    >
      <span className="flex shrink-0 -space-x-2">
        {people.slice(0, 3).map((person) => (
          <Avatar key={person.user_id} person={person} className="size-6" />
        ))}
      </span>
      <span className="truncate">
        {people.length === 1 ? `${people[0]!.username} answered` : plural(people.length, "new answer")}
      </span>
    </Link>
  );
}

/** Next to the way to Home, where `NewAnswers` is. */
export function NewAnswersDot({ className }: { className?: string }) {
  const news = useInviteNews();
  if (news.length === 0) return null;
  return <span role="img" aria-label="New answers" className={cn("size-2 shrink-0 rounded-full bg-primary", className)} />;
}
