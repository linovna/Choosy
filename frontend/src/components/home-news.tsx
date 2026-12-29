import { ChevronRightIcon } from "lucide-react";
import { Link } from "react-router";
import { Avatar } from "@/components/avatar";
import { Cover } from "@/components/cover";
import { pathToNew, SkinPictures } from "@/components/new-skins";
import { sayNews, type HomeNews } from "@choosy/shared/home-news";
import { groupPagePath } from "@/lib/groups";
import { groupPath, invitePath } from "@/lib/invites";

function pathOf(news: HomeNews): string {
  if (news.kind === "skin") return pathToNew(news.names);
  if (news.kind === "answer") return groupPath(news.latest.token);
  if (news.kind === "invite" && news.count === 1) return groupPagePath(news.latest.group.code);
  return news.kind === "ask" && news.count === 1 ? invitePath(news.latest.token) : "/friends";
}

/** Someone waits for me, or I won something, in one line: the only one, above the rest. */
export function News({ news, onOpen }: { news: HomeNews; onOpen: () => void }) {
  const { title, detail } = sayNews(news);
  return (
    <Link to={pathOf(news)} onClick={onOpen} className="flex w-full items-center gap-3 rounded-2xl bg-primary/20 p-3 transition-colors hover:bg-primary/30 sm:gap-4 sm:px-4">
      {news.kind === "skin" ? (
        <SkinPictures large names={news.names} />
      ) : (
        <span className="flex shrink-0 -space-x-3">
          {news.people.slice(0, 3).map((person) => (
            <Avatar key={person.user_id} person={person} className="size-10" />
          ))}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{title}</span>
        {detail && <span className="block truncate text-sm text-foreground/75">{detail}</span>}
      </span>
      {news.picture && <Cover src={news.picture} className="size-10 rounded-lg" />}
      <ChevronRightIcon className="size-5 shrink-0 text-foreground/75" aria-hidden />
    </Link>
  );
}
