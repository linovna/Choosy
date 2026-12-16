import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { useShell } from "@/components/app-shell";
import { EditableAvatar } from "@/components/avatar-dialog";
import { ChangePasswordButton } from "@/components/change-password";
import { DeleteAccountButton } from "@/components/delete-account";
import { Button } from "@/components/ui/button";
import { ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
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
              <div className="flex flex-col gap-6 sm:flex-row sm:gap-8">
                <EditableAvatar user={me} labelled className="size-32" />
                <ProfileForm key={me.user_id} user={me} />
              </div>
              <div className="flex flex-col gap-2 border-t pt-5 sm:flex-row">
                <ChangePasswordButton />
                <Button variant="outline" onClick={signOut}>
                  Sign out
                </Button>
                {/* Away from the others: it is not one to press by mistake. */}
                <div className="flex flex-col sm:ml-auto">
                  <DeleteAccountButton />
                </div>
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
  const cancel = () => {
    setUsername(user.username);
    setEmail(user.email);
    setPassword("");
    save.reset();
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ username: username.trim(), ...(newEmail && { email: email.trim(), current_password: password }) });
  };
  return (
    <form onSubmit={onSubmit} className="flex min-w-0 flex-1 flex-col gap-4">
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
      {changed && (
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={cancel} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" busy={save.isPending} disabled={!username.trim()}>
            Save
          </Button>
        </div>
      )}
    </form>
  );
}
