import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useShell } from "@/components/app-shell";
import { Avatar } from "@/components/avatar";
import { DeleteAccountButton } from "@/components/delete-account";
import { EditAccountButton } from "@/components/edit-account";
import { HowLink } from "@/components/how-link";
import { PageHead } from "@/components/page-head";
import { Button } from "@/components/ui/button";
import { ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { SwitchField } from "@/components/ui/switch";
import { VisibilityField } from "@/components/visibility";
import { api, type User } from "@/lib/api";
import { NETWORKS } from "@/lib/networks";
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
      <PageHead title="Settings" />
      <div className="mt-2 flex flex-col gap-5">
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
                <Avatar person={me} className="size-28" />
                <div className="w-full min-w-0 flex-1 max-sm:text-center">
                  <p className="line-clamp-2 font-display text-2xl leading-tight font-extrabold tracking-tight wrap-anywhere sm:text-3xl">{me.username}</p>
                  <p className="mt-1 truncate text-sm text-muted-foreground sm:text-base" data-tip={me.email}>
                    {me.email}
                  </p>
                </div>
                <EditAccountButton user={me} />
              </div>
            </Section>
            <Section title="Where to find you">
              <SocialsForm key={me.user_id} user={me} />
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
        <HowLink className="self-center">How it works</HowLink>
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
  const chosen = visibility.isPending ? visibility.variables : user.visibility;
  const suggested = usePrivacy("is_suggested");
  return (
    <>
      <div>
        <VisibilityField value={chosen} onChange={(v) => visibility.mutate(v)} />
        {chosen !== "public" && <p className="mt-3 text-sm text-muted-foreground">You still count on the taste map, as a dot without a name.</p>}
      </div>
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

function SocialsForm({ user }: { user: User }) {
  const client = useQueryClient();
  const saved = { instagram: user.instagram ?? "", tiktok: user.tiktok ?? "", snapchat: user.snapchat ?? "" };
  const [names, setNames] = useState(saved);
  const save = useMutation({
    mutationFn: api.updateMe,
    onSuccess: (me) => {
      client.setQueryData(meQuery.queryKey, me);
      void client.invalidateQueries({ queryKey: ["profile"] });
      // As the server read them: an address becomes a name.
      setNames({ instagram: me.instagram ?? "", tiktok: me.tiktok ?? "", snapchat: me.snapchat ?? "" });
      toast.success("Profile saved");
    },
  });
  const changed = NETWORKS.filter(({ key }) => names[key].trim() !== saved[key]);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(Object.fromEntries(changed.map(({ key }) => [key, names[key]])));
      }}
      className="flex flex-col gap-4"
    >
      <p className="text-sm text-muted-foreground">Whoever can see your profile sees these too, and can write to you there.</p>
      <div className="grid gap-4 sm:grid-cols-3">
        {NETWORKS.map(({ key, label }) => (
          <Field
            key={key}
            label={label}
            name={key}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="username"
            value={names[key]}
            onChange={(e) => setNames({ ...names, [key]: e.target.value })}
          />
        ))}
      </div>
      {save.error && <ErrorText>{save.error.message}</ErrorText>}
      {changed.length > 0 && (
        <div className="flex justify-end gap-2">
          <Button
            variant="ghost"
            disabled={save.isPending}
            onClick={() => {
              setNames(saved);
              save.reset();
            }}
          >
            Cancel
          </Button>
          <Button type="submit" busy={save.isPending}>
            Save
          </Button>
        </div>
      )}
    </form>
  );
}
