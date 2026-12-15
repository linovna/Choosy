import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { ConvertGuestForm } from "@/components/account-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { SwitchField } from "@/components/ui/switch";
import { Volume } from "@/components/ui/volume";
import { VisibilityField } from "@/components/visibility";
import { api, session, type User } from "@/lib/api";
import { player } from "@/lib/player";
import { preferences, usePreferences } from "@/lib/preferences";
import { meQuery, useMe } from "@/lib/queries";

export function SettingsPage() {
  const { data: me } = useMe();
  const prefs = usePreferences();
  const signOut = () => {
    player.stop();
    session.clear();
  };

  const account = me && (
    <Section title={me.is_guest ? "Keep your rankings" : "Account"}>
      {me.is_guest ? (
        <>
          <p className="text-sm text-muted-foreground">Without an account, they are deleted after 24 hours, or when you sign out.</p>
          <ConvertGuestForm />
        </>
      ) : (
        <ProfileForm key={me.user_id} user={me} />
      )}
      <div>
        <Button variant="outline" onClick={signOut}>
          Sign out
        </Button>
      </div>
    </Section>
  );

  return (
    <div className="max-w-2xl">
      <title>Settings · Music Rankings</title>
      <h1 className="py-6 text-3xl sm:text-4xl">Settings</h1>
      <div className="flex flex-col gap-5">
        {me?.is_guest && account}
        <Section title="Listening">
          <SwitchField
            label="Play a preview when a duel opens"
            description="One of the two songs, at random."
            checked={prefs.autoplay}
            onCheckedChange={(autoplay) => preferences.set({ autoplay })}
          />
          <div className="flex items-center justify-between gap-6">
            <p className="text-sm font-medium">Volume of the previews</p>
            <Volume />
          </div>
        </Section>
        <Section title="Playlists">
          <SwitchField
            label="Ask before removing a track"
            checked={prefs.confirmTrackRemoval}
            onCheckedChange={(confirmTrackRemoval) => preferences.set({ confirmTrackRemoval })}
          />
        </Section>
        {me && !me.is_guest && (
          <Section title="Privacy">
            <Privacy user={me} />
          </Section>
        )}
        {!me?.is_guest && account}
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
  const save = useMutation({
    mutationFn: api.updateMe,
    onSuccess: (saved) => {
      client.setQueryData(meQuery.queryKey, saved);
      setEmail(saved.email);
      toast.success("Profile saved");
    },
  });
  const changed = username.trim() !== user.username || email.trim() !== user.email;
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ username: username.trim(), email: email.trim() });
  };
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field label="Username" name="username" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={50} required />
      <Field
        label="Email"
        name="email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={save.error?.message}
        required
      />
      <div>
        <Button type="submit" busy={save.isPending} disabled={!changed || !username.trim()}>
          Save
        </Button>
      </div>
    </form>
  );
}
