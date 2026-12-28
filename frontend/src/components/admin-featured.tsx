import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DicesIcon, RotateCcwIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Answer } from "@/components/admin-answer";
import { Panel } from "@/components/admin-charts";
import { Cover } from "@/components/cover";
import { Skeleton } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Dialog, ErrorText } from "@/components/ui/dialog";
import { SearchField } from "@/components/ui/search-field";
import { cn } from "@/lib/cn";
import { api, type FeaturedMusic } from "@choosy/shared/api";
import { thumbnail } from "@choosy/shared/cover-size";
import { formatShortDay } from "@choosy/shared/format";
import { useDebounced } from "@choosy/shared/use-debounced";
import { adminFeaturedQuery, HOME_TODAY, weeksQuery } from "@choosy/shared/queries";

type Kind = "album" | "track";

const NAMES = {
  album: { title: "Album of the week", aside: "From Monday to Sunday", now: "This week", what: "album" },
  track: { title: "Song of the day", aside: "Changes at midnight, UTC", now: "Today", what: "song" },
};

/** What Home shows to everyone, now and next: chosen by itself, unless one of us plans it. */
export function AdminFeatured() {
  return (
    <div className="grid grid-cols-1 items-start gap-3 sm:gap-4 md:grid-cols-2">
      <Coming kind="album" />
      <Coming kind="track" />
    </div>
  );
}

/** Whatever changes one of them may change those chosen after it. */
function useChange<T>(kind: Kind, mutationFn: (given: T) => Promise<unknown>, done: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      void client.invalidateQueries({ queryKey: kind === "album" ? weeksQuery.queryKey : HOME_TODAY });
      await client.invalidateQueries({ queryKey: adminFeaturedQuery(kind).queryKey });
      toast.success(done);
    },
  });
}

function Coming({ kind }: { kind: Kind }) {
  const { title, aside, now } = NAMES[kind];
  const [replaced, replace] = useState<{ day: string; when: string }>();
  const whenOf = (i: number, day: string) => (i === 0 ? now : formatShortDay(day));
  const leave = useChange(kind, (day: string) => api.leaveFeatured(kind, day), "Chosen by itself again");
  const draw = useChange(kind, (day: string) => api.drawFeatured(kind, day), "Another one is chosen");
  const drawAll = useChange(kind, () => api.drawFeatured(kind), "Other ones are chosen");
  const error = leave.error ?? draw.error ?? drawAll.error;
  return (
    <Answer query={adminFeaturedQuery(kind)}>
      {(coming) => (
        <Panel title={title} aside={aside}>
          <Button variant="secondary" size="sm" className="mb-4" busy={drawAll.isPending} onClick={() => drawAll.mutate(undefined)}>
            {!drawAll.isPending && <DicesIcon />} Reroll all the next ones
          </Button>
          <ol className="flex flex-col">
            {coming.map((music, i) => (
              <li key={music.day} className="flex items-center gap-3 border-b border-border/60 py-3 first:pt-0 last:border-0 last:pb-0">
                <Cover src={thumbnail(music.cover_url)} className="size-14 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-xs", i === 0 || music.is_planned ? "font-semibold" : "text-muted-foreground")}>{[whenOf(i, music.day), music.is_planned && "Planned"].filter(Boolean).join(" · ")}</p>
                  <Names music={music} />
                </div>
                {music.is_planned ? (
                  <Button variant="ghost" size="icon-sm" busy={leave.isPending && leave.variables === music.day} onClick={() => leave.mutate(music.day)} aria-label={`Let Choosy choose instead of ${music.title}`} data-tip="Let Choosy choose">
                    <RotateCcwIcon />
                  </Button>
                ) : (
                  <Button variant="ghost" size="icon-sm" busy={draw.isPending && draw.variables === music.day} onClick={() => draw.mutate(music.day)} aria-label={`Reroll ${music.title}`} data-tip="Reroll">
                    <DicesIcon />
                  </Button>
                )}
                <Button variant="secondary" size="sm" onClick={() => replace({ day: music.day, when: whenOf(i, music.day) })} aria-label={`Replace ${music.title}`}>
                  Replace
                </Button>
              </li>
            ))}
          </ol>
          {error && <ErrorText>{error.message}</ErrorText>}
          {replaced && <Replace key={replaced.day} kind={kind} {...replaced} onClose={() => replace(undefined)} />}
        </Panel>
      )}
    </Answer>
  );
}

/** `album`: of a song, to tell its versions apart. */
const Names = ({ music: { title, artist }, album }: { music: FeaturedMusic; album?: string }) => (
  <>
    <span className="block truncate font-medium">{title}</span>
    <span className="block truncate text-sm text-muted-foreground">{[artist, album].filter(Boolean).join(" · ")}</span>
  </>
);

function Replace({ kind, day, when, onClose }: { kind: Kind; day: string; when: string; onClose: () => void }) {
  const { title, what } = NAMES[kind];
  const [typed, type] = useState("");
  const text = useDebounced(typed.trim(), 350);
  const { data: found, error, isFetching } = useQuery({
    queryKey: ["admin", "featured", kind, "search", text],
    queryFn: () => api.searchFeatured(kind, text),
    enabled: text !== "",
    placeholderData: (before) => (text ? before : undefined),
  });
  const plan = useChange(kind, (id: number) => api.planFeatured(kind, day, id), "Planned");
  return (
    <Dialog open onOpenChange={onClose} title={`${title}, ${when === "Today" || when === "This week" ? when.toLowerCase() : when}`}>
      <SearchField label={`Search ${kind === "album" ? "an album" : "a song"} on Deezer`} placeholder={`Search ${kind === "album" ? "an album" : "a song"}`} value={typed} onChange={type} autoFocus />
      {(error ?? plan.error) && <ErrorText>{(error ?? plan.error)!.message}</ErrorText>}
      {!found && isFetching && <Skeleton className="h-72 rounded-2xl" />}
      {found?.length === 0 && !isFetching && <p className="text-muted-foreground">No {what} found.</p>}
      {!!found?.length && (
        <ul className="-mx-3 max-h-96 overflow-y-auto">
          {found.map((music) => (
            <li key={music.deezer_id}>
              <button type="button" disabled={plan.isPending} onClick={() => plan.mutate(music.deezer_id, { onSuccess: onClose })} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors hover:bg-foreground/10 disabled:opacity-50">
                <Cover src={thumbnail(music.cover_url)} className="size-12 rounded-lg" />
                <span className="min-w-0 flex-1">
                  <Names music={music} album={kind === "track" ? music.album : undefined} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
