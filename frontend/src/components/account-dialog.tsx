import { useMutation } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { api, session } from "@/lib/api";

export type AccountMode = "sign-in" | "sign-up";

interface AccountDialogProps {
  mode: AccountMode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onModeChange: (mode: AccountMode) => void;
}

export function AccountDialog({ mode, open, onOpenChange, onModeChange }: AccountDialogProps) {
  const signUp = mode === "sign-up";
  const submit = useMutation({
    mutationFn: async (form: FormData) => {
      const value = (name: string) => String(form.get(name) ?? "");
      const credentials = { email: value("email").trim(), password: value("password") };
      if (signUp) await api.register({ username: value("username").trim(), ...credentials });
      return api.login(credentials);
    },
    onSuccess: (token) => session.set(token.access_token),
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit.mutate(new FormData(event.currentTarget));
  };
  const close = (next: boolean) => {
    submit.reset();
    onOpenChange(next);
  };
  const switchMode = () => {
    submit.reset();
    onModeChange(signUp ? "sign-in" : "sign-up");
  };

  return (
    <Dialog open={open} onOpenChange={close} title={signUp ? "Create your account" : "Sign in"}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {signUp && <Field label="Username" name="username" autoComplete="username" maxLength={50} required />}
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete={signUp ? "new-password" : "current-password"}
          minLength={signUp ? 8 : undefined}
          hint={signUp ? "At least 8 characters" : undefined}
          required
        />
        {submit.error && <ErrorText>{submit.error.message}</ErrorText>}
        <Button type="submit" size="lg" busy={submit.isPending} className="mt-2">
          {signUp ? "Create account" : "Sign in"}
        </Button>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        {signUp ? "Already have an account?" : "New here?"}{" "}
        <button type="button" onClick={switchMode} className="rounded font-semibold text-primary-text hover:underline">
          {signUp ? "Sign in instead" : "Create an account"}
        </button>
      </p>
    </Dialog>
  );
}
