import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { useShell } from "@/components/app-shell";
import { EditableAvatar } from "@/components/avatar-dialog";
import { Button } from "@/components/ui/button";
import { ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { SwitchField } from "@/components/ui/switch";
import { Volume } from "@/components/ui/volume";
import { VisibilityField } from "@/components/visibility";
import { api, session, type User } from "@/lib/api";
import { preferences, usePreferences } from "@/lib/preferences";
import { meQuery, useMe } from "@/lib/queries";
import { signOut } from "@/lib/sign-out";

export function SettingsPage() {
  const { data: me } = useMe();
  const prefs = usePreferences();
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
        <Section title="Listening">
          <SwitchField
            label="Keep a preview playing during duels"
            description="One of the two songs at random, then the other."
            checked={prefs.autoplay}
            onCheckedChange={(autoplay) => preferences.set({ autoplay })}
          />
          <div className="flex items-center justify-between gap-6">
            <p className="text-sm font-medium">Volume of the previews</p>
            <Volume />
          </div>
        </Section>
        <Section title="Rankings">
          <SwitchField
            label="Ask before removing a track"
            checked={prefs.confirmTrackRemoval}
            onCheckedChange={(confirmTrackRemoval) => preferences.set({ confirmTrackRemoval })}
          />
          <SwitchField
            label="Show the margin of each rating"
            description="1240 ±90: the real rating is almost surely within 90 points. It shrinks as you play."
            checked={prefs.showMargins}
            onCheckedChange={(showMargins) => preferences.set({ showMargins })}
          />
        </Section>
        {me && !me.is_guest && (
          <Section title="Privacy">
            <Privacy user={me} />
          </Section>
        )}
        {me && !me.is_guest && (
          <Section title="Account">
            <EditableAvatar user={me} className="size-24" />
            <ProfileForm key={me.user_id} user={me} />
            <PasswordForm />
            <div>
              <Button variant="outline" onClick={signOut}>
                Sign out
              </Button>
            </div>
          </Section>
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
        label="Suggest me to friends of my friends"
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

function ProfileForm({ user }: { user: User }) {
  const client = useQueryClient();
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [password, setPassword] = useState("");
  const save = useMutation({
    mutationFn: api.updateMe,
    onSuccess: (saved) => {
      client.setQueryData(meQuery.queryKey, saved);
      // As the server tidied them.
      setUsername(saved.username);
      setEmail(saved.email);
      setPassword("");
      toast.success("Profile saved");
    },
  });
  const newEmail = email.trim().toLowerCase() !== user.email;
  const changed = username.trim() !== user.username || email.trim() !== user.email;
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ username: username.trim(), ...(newEmail && { email: email.trim(), current_password: password }) });
  };
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field label="Name" name="name" autoComplete="nickname" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={50} required />
      <Field
        label="Email"
        name="email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      {newEmail && (
        <Field
          label="Current password"
          name="current_password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      )}
      {save.error && <ErrorText>{save.error.message}</ErrorText>}
      <div>
        <Button type="submit" busy={save.isPending} disabled={!changed || !username.trim()}>
          Save
        </Button>
      </div>
    </form>
  );
}

function PasswordForm() {
  const save = useMutation({ mutationFn: api.changePassword });
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    save.mutate(
      { current_password: String(values.get("current_password")), new_password: String(values.get("new_password")) },
      {
        onSuccess: (token) => {
          session.set(token.access_token);
          form.reset();
          toast.success("Password changed");
        },
      },
    );
  };
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 border-t pt-5">
      <Field label="Current password" name="current_password" type="password" autoComplete="current-password" required />
      <Field label="New password (8 characters or more)" name="new_password" type="password" autoComplete="new-password" minLength={8} required />
      {save.error && <ErrorText>{save.error.message}</ErrorText>}
      <div>
        <Button type="submit" busy={save.isPending}>
          Change password
        </Button>
      </div>
    </form>
  );
}
