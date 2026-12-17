import { useQuery } from "@tanstack/react-query";
import type { MouseEvent, ReactNode } from "react";
import { useNavigate } from "react-router";
import { profilePath } from "@/components/avatar";
import { ErrorState, Skeleton } from "@/components/feedback";
import { BigMascot } from "@/components/mascot";
import { PreviewHeader, ProfileSections, ProfileSkeleton } from "@/components/profile";
import { profileQuery } from "@/lib/queries";

/** A list on the left, the person chosen in it on the right. On a small screen, the list alone. */
export const LIST_AND_PROFILE = "xl:grid xl:grid-cols-[20rem_minmax(0,1fr)] xl:items-start xl:gap-12";
/** Its own scroll: whoever is chosen at the bottom of a long list shows without going back up. The margin is for the rows. */
export const LIST_SIDE = "xl:sticky xl:top-8 xl:-mx-3 xl:max-h-[calc(100dvh-4rem)] xl:overflow-y-auto xl:px-3";

/** Remounted for each person: give it a key. A click anywhere opens the profile; the keyboard has the link of the name. */
export function ProfilePreview({ username }: { username: string }) {
  const { data: profile, error, refetch } = useQuery(profileQuery(username));
  const navigate = useNavigate();
  if (error && !profile) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!profile) return <ProfileSkeleton />;
  const open = ({ target, currentTarget }: MouseEvent) => {
    // What can be pressed keeps its own use, and so does a dialog opened from here, which is elsewhere in the page.
    if (!(target instanceof Element) || !currentTarget.contains(target) || target.closest("a, button")) return;
    if (window.getSelection()?.isCollapsed === false) return;
    void navigate(profilePath(profile.user.username));
  };
  return (
    <section onClick={open} className="group/preview min-w-0 cursor-pointer" aria-label={`Preview of ${profile.user.username}`}>
      <PreviewHeader profile={profile} />
      {!profile.hidden && <ProfileSections profile={profile} preview />}
    </section>
  );
}

/** The eyes in the middle of a page without anyone. */
export function NoOne({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[calc(100dvh-20rem)] flex-col items-center justify-center text-center">
      <BigMascot className="h-20 sm:h-28" />
      <h2 className="mt-8 text-3xl text-balance sm:text-4xl">{title}</h2>
      <div className="mt-3 max-w-md text-balance text-muted-foreground">{children}</div>
    </div>
  );
}

export function PeopleLoading() {
  return (
    <div className="space-y-2" aria-label="Loading">
      <Skeleton className="h-14" />
      <Skeleton className="h-14" />
    </div>
  );
}
