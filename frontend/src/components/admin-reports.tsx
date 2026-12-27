import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldCheckIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback";
import { REPORT_REASONS } from "@choosy/shared/report";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { api, type Person, type ReportedPerson } from "@choosy/shared/api";
import { formatDaysAgo, plural } from "@choosy/shared/format";
import { profilePath } from "@choosy/shared/profile-path";
import { adminReportsQuery } from "@choosy/shared/queries";

/** People to decide on, then those who are suspended. */
export function AdminReports() {
  const { data, error, refetch } = useQuery(adminReportsQuery);
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-60 rounded-3xl" />;
  const waiting = data.filter((p) => p.is_active);
  const suspended = data.filter((p) => !p.is_active);
  return (
    <>
      {waiting.length === 0 ? (
        <EmptyState icon={<ShieldCheckIcon />} title="No report to read" />
      ) : (
        <ul aria-label="Reported people" className="grid items-start gap-4 lg:grid-cols-2">
          {waiting.map((reported) => (
            <Reported key={reported.person.user_id} reported={reported} />
          ))}
        </ul>
      )}
      {suspended.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-xl">Suspended</h2>
          <ul aria-label="Suspended people" className="grid items-start gap-4 lg:grid-cols-2">
            {suspended.map((reported) => (
              <Reported key={reported.person.user_id} reported={reported} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function useModeration(change: (code: string) => Promise<null>, done: (name: string) => string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (person: Person) => change(person.code),
    onSuccess: async (_, person) => {
      await client.invalidateQueries({ queryKey: ["admin"] });
      toast.success(done(person.username));
    },
  });
}

function Reported({ reported: { person, is_active: isActive, reports } }: { reported: ReportedPerson }) {
  const [asking, setAsking] = useState(false);
  const dismiss = useModeration(api.dismissReports, (name) => `The reports on ${name} are closed`);
  const suspend = useModeration(api.suspend, (name) => `${name} is suspended`);
  const restore = useModeration(api.restore, (name) => `${name} is back`);
  const failed = dismiss.error ?? restore.error;
  return (
    <li className="rounded-3xl bg-card p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <Avatar person={person} className="size-12" />
        <div className="min-w-0">
          {/* Suspended, their page no longer exists for anyone. */}
          {isActive ? (
            <Link to={profilePath(person)} className="block truncate font-semibold hover:underline">
              {person.username}
            </Link>
          ) : (
            <p className="truncate font-semibold">{person.username}</p>
          )}
          <p className="text-sm text-muted-foreground">{reports.length > 0 ? plural(reports.length, "report") : "No report left"}</p>
        </div>
      </div>
      {reports.length > 0 && (
        <ul className="mt-4 flex max-h-80 flex-col gap-4 overflow-y-auto">
          {reports.map(({ reporter, reason, details, created_at }) => (
            <li key={reporter.user_id} className="border-l-2 border-border pl-4 text-sm">
              <p className="font-medium">{REPORT_REASONS[reason]}</p>
              {details && <p className="mt-0.5 break-words whitespace-pre-line">{details}</p>}
              <p className="mt-0.5 text-muted-foreground">
                {reporter.username}, {formatDaysAgo(created_at)}
              </p>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        {isActive ? (
          <Button
            variant="destructive"
            size="sm"
            onClick={() => {
              suspend.reset();
              setAsking(true);
            }}
          >
            Suspend
          </Button>
        ) : (
          <Button variant="secondary" size="sm" busy={restore.isPending} onClick={() => restore.mutate(person)}>
            Restore
          </Button>
        )}
        {reports.length > 0 && (
          <Button variant="secondary" size="sm" busy={dismiss.isPending} onClick={() => dismiss.mutate(person)}>
            Close the reports
          </Button>
        )}
      </div>
      {failed && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {failed.message}
        </p>
      )}
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={`Suspend ${person.username}?`}
        description="They can no longer sign in, and nobody finds them any more. Nothing is deleted: you can restore them here."
        confirmLabel="Suspend"
        busy={suspend.isPending}
        error={suspend.error?.message}
        onConfirm={() => suspend.mutate(person, { onSuccess: () => setAsking(false) })}
      />
    </li>
  );
}
