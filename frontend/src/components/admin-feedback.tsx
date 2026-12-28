import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MessageCircleIcon } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";
import { Answer } from "@/components/admin-answer";
import { Avatar } from "@/components/avatar";
import { EmptyState } from "@/components/feedback";
import { Choice } from "@/components/how-it-works-figure";
import { Button } from "@/components/ui/button";
import { api, type Feedback, type FeedbackKind } from "@choosy/shared/api";
import { formatDaysAgo } from "@choosy/shared/format";
import { profilePath } from "@choosy/shared/profile-path";
import { adminFeedbackQuery } from "@choosy/shared/queries";

const KINDS: [FeedbackKind | "all", string][] = [
  ["all", "All"],
  ["idea", "Ideas"],
  ["problem", "Problems"],
];

/** What people wrote, until it is handled. */
export function AdminFeedback() {
  // In the address, so that Back from a profile finds it again.
  const [params, setParams] = useSearchParams();
  const kind = KINDS.find(([value]) => value === params.get("kind"))?.[0] ?? "all";
  const setKind = (value: FeedbackKind | "all") => setParams(value === "all" ? {} : { kind: value }, { replace: true, preventScrollReset: true });
  return (
    <Answer query={adminFeedbackQuery}>
      {(data) => {
        const shown = data.filter((written) => kind === "all" || written.kind === kind);
        return (
          <>
            {data.length > 0 && (
              <div className="flex">
                <Choice label="What to show" options={KINDS} value={kind} onChange={setKind} />
              </div>
            )}
            {shown.length === 0 ? (
              <EmptyState icon={<MessageCircleIcon />} title="Nothing to read" />
            ) : (
              <ul aria-label="Feedback" className="grid items-start gap-4 lg:grid-cols-2">
                {shown.map((written) => (
                  <Written key={written.feedback_id} written={written} />
                ))}
              </ul>
            )}
          </>
        );
      }}
    </Answer>
  );
}

function Written({ written: { feedback_id, kind, words, app, author, created_at } }: { written: Feedback }) {
  const client = useQueryClient();
  const close = useMutation({
    mutationFn: () => api.closeFeedback(feedback_id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: adminFeedbackQuery.queryKey });
      toast.success("Closed");
    },
  });
  return (
    <li className="flex flex-col gap-4 rounded-3xl bg-card p-5 sm:p-6">
      <div className="flex items-center gap-3">
        {author && <Avatar person={author} className="size-10" />}
        <div className="min-w-0 flex-1">
          {author ? (
            <Link to={profilePath(author)} className="block truncate font-semibold hover:underline">
              {author.username}
            </Link>
          ) : (
            <p className="font-semibold">A guest</p>
          )}
          <p className="text-sm text-muted-foreground">{[formatDaysAgo(created_at), app ? `App ${app}` : "Site"].join(" · ")}</p>
        </div>
        <span className="rounded-full bg-foreground/10 px-2.5 py-1 text-xs font-semibold">{kind === "idea" ? "Idea" : "Problem"}</span>
      </div>
      <p className="max-h-80 overflow-y-auto wrap-anywhere whitespace-pre-line">{words}</p>
      <div>
        <Button variant="secondary" size="sm" busy={close.isPending} onClick={() => close.mutate()}>
          Close
        </Button>
      </div>
      {close.error && (
        <p role="alert" className="text-sm text-destructive">
          {close.error.message}
        </p>
      )}
    </li>
  );
}
