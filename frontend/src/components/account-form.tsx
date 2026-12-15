import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { api, session } from "@/lib/api";
import { meQuery } from "@/lib/queries";

export type AccountMode = "sign-up" | "sign-in";

export const ACCOUNT_TITLES: Record<AccountMode, string> = { "sign-up": "Create your account", "sign-in": "Sign in" };

interface AccountFormProps {
  mode: AccountMode;
  onModeChange: (mode: AccountMode) => void;
}

const field = (form: FormData, name: string) => String(form.get(name) ?? "");
const credentialsOf = (form: FormData) => ({ email: field(form, "email").trim(), password: field(form, "password") });
const newAccountOf = (form: FormData) => ({ username: field(form, "username").trim(), ...credentialsOf(form) });

export function AccountForm({ mode, onModeChange }: AccountFormProps) {
  const signUp = mode === "sign-up";
  const submit = useMutation({
    mutationFn: async (form: FormData) => {
      if (signUp) await api.register(newAccountOf(form));
      return api.login(credentialsOf(form));
    },
    onSuccess: (token) => session.set(token.access_token),
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit.mutate(new FormData(event.currentTarget));
  };
  const switchMode = () => {
    submit.reset();
    onModeChange(signUp ? "sign-in" : "sign-up");
  };

  return (
    <div>
      <form onSubmit={onSubmit} className="flex flex-col gap-4 short:gap-3">
        <AccountFields signUp={signUp} />
        {submit.error && <ErrorText>{submit.error.message}</ErrorText>}
        <Button type="submit" size="lg" busy={submit.isPending} className="mt-2">
          {signUp ? "Create account" : "Sign in"}
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-muted-foreground short:mt-3">
        {signUp ? "Already have an account?" : "New here?"}{" "}
        <button type="button" onClick={switchMode} className="rounded font-semibold text-primary-text hover:underline">
          {signUp ? "Sign in instead" : "Create an account"}
        </button>
      </p>
    </div>
  );
}

/** Turns the guest signed in into a real account, with its playlists and rankings. */
export function ConvertGuestForm() {
  const client = useQueryClient();
  const submit = useMutation({
    mutationFn: (form: FormData) => api.convertGuest(newAccountOf(form)),
    onSuccess: (token) => {
      session.set(token.access_token);
      toast.success("Account created");
      return client.invalidateQueries({ queryKey: meQuery.queryKey });
    },
  });
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit.mutate(new FormData(event.currentTarget));
  };
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <AccountFields signUp />
      {submit.error && <ErrorText>{submit.error.message}</ErrorText>}
      <div>
        <Button type="submit" busy={submit.isPending}>
          Create account
        </Button>
      </div>
    </form>
  );
}

function AccountFields({ signUp }: { signUp: boolean }) {
  return (
    <>
      {signUp && <Field label="Username" name="username" autoComplete="username" maxLength={50} required />}
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field
        label={signUp ? "Password (8 characters or more)" : "Password"}
        name="password"
        type="password"
        autoComplete={signUp ? "new-password" : "current-password"}
        minLength={signUp ? 8 : undefined}
        required
      />
    </>
  );
}
