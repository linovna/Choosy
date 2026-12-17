import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { useShell } from "@/components/app-shell";
import { EditableAvatar } from "@/components/avatar-dialog";
import { DeleteAccountButton } from "@/components/delete-account";
import { EditAccountButton } from "@/components/edit-account";
import { Button } from "@/components/ui/button";
import { SwitchField } from "@/components/ui/switch";
import { VisibilityField } from "@/components/visibility";
import { api, type User } from "@/lib/api";
import { preferences, usePreference } from "@/lib/preferences";
import { meQuery, useMe } from "@/lib/queries";
import { signOut } from "@/lib/sign-out";

export function SettingsPage() {
  const { data: me } = useMe();
  const showMargins = usePreference("showMargins");
  const { openSignUp } = useShell();

  return (
    <div className="max-w-2xl">
      <title>Settings · Choosy</title>
      <h1 className="py-6 text-3xl sm:text-4xl">Settings</h1>
      <div className="flex flex-col gap-5">
        {me?.is_guest && (
          <Section title="Keep your rankings">
            <p className="text-sm text-muted-foreground">Without an account, they are deleted after 24 hours, or when you sign out.</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={openSignUp}>Create an account</Button>
              <Button variant="ghost" onClick={signOut}>
                Sign out
              </Button>
            </div>
          </Section>
        )}
        {me && !me.is_guest && (
          <>
            <Section title="Account">
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-6">
                <EditableAvatar user={me} onCard className="size-28" />
                <div className="w-full min-w-0 flex-1 max-sm:text-center">
                  <p className="line-clamp-2 font-display text-2xl leading-tight font-extrabold tracking-tight wrap-anywhere sm:text-3xl">{me.username}</p>
                  <p className="mt-1 truncate text-sm text-muted-foreground sm:text-base" title={me.email}>
                    {me.email}
                  </p>
                </div>
                <EditAccountButton user={me} />
              </div>
            </Section>
            <Section title="Privacy">
              <Privacy user={me} />
            </Section>
          </>
        )}
        <Section title="Rankings">
          <SwitchField
            label="Show the margin of each rating"
            description="1240 ±90: the real rating is almost surely within 90 points. It shrinks as you play."
            checked={showMargins}
            onCheckedChange={(showMargins) => preferences.set({ showMargins })}
          />
        </Section>
        {/* Last and apart: nobody comes for it often, nor should press it by mistake. */}
        {me && !me.is_guest && (
          <div className="flex justify-center">
            <DeleteAccountButton />
          </div>
        )}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-5 rounded-3xl bg-card p-6">
      <h2 className="text-xl">{title}</h2>
      {children}
    </section>
  );
}

function Privacy({ user }: { user: User }) {
  const visibility = usePrivacy("visibility");
  const suggested = usePrivacy("is_suggested");
  return (
    <>
      <VisibilityField value={visibility.isPending ? visibility.variables : user.visibility} onChange={(v) => visibility.mutate(v)} />
      <SwitchField
        label="Suggest me to other people"
        checked={suggested.isPending ? suggested.variables : user.is_suggested}
        onCheckedChange={(checked) => suggested.mutate(checked)}
      />
    </>
  );
}

function usePrivacy<K extends "visibility" | "is_suggested">(field: K) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (value: User[K]) => api.updateMe({ [field]: value }),
    // Only this field: the other one may be saving too.
    onSuccess: (saved) => client.setQueryData(meQuery.queryKey, (me) => me && { ...me, [field]: saved[field] }),
    onError: (error) => toast.error(error.message),
  });
}
