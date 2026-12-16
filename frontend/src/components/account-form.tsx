import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { api, ApiError, session } from "@/lib/api";
import { cn } from "@/lib/cn";
import { meQuery } from "@/lib/queries";

export type Credentials = { email: string; password: string };

interface FormProps {
  /** What is typed, kept by the parent. */
  draft: Credentials;
  onDraftChange: (draft: Credentials) => void;
  /** Each page places the buttons in its own way. `back` is null when there is nowhere to go back to. */
  buttons: (state: { label: string; busy: boolean; back: (() => void) | null }) => ReactNode;
}

type Step = "email" | "password" | "username";
const STEPS: Step[] = ["email", "password", "username"];
const MIN_PASSWORD = 8;
/** In bytes, like the server: an accent takes two. */
const MAX_PASSWORD = 72;

interface SignUpStepsProps extends FormProps {
  /** Creates the account and gives its token. */
  create: (credentials: Credentials) => Promise<string>;
  onDone: (token: string) => unknown;
  /** Going back from the first step. */
  onLeave?: () => void;
  /** Offered when the address already has an account. */
  onSignIn?: () => void;
  /** Puts the focus in the first field at once. The next ones always get it. */
  autoFocus?: boolean;
}

/**
 * One question at a time: email, password, username. The account exists once the password is given: an address already
 * taken is known before the last question, and leaving there loses nothing but the choice of the name.
 */
export function SignUpSteps({ draft, onDraftChange, create, onDone, onLeave, onSignIn, autoFocus, buttons }: SignUpStepsProps) {
  const [step, setStep] = useState<Step>("email");
  const [moved, setMoved] = useState<"forward" | "back" | null>(null);
  const [username, setUsername] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const go = (to: Step) => {
    setMoved(STEPS.indexOf(to) > STEPS.indexOf(step) ? "forward" : "back");
    setStep(to);
  };

  const submit = useMutation({
    mutationFn: async () => {
      if (token === null) {
        if (draft.password.length < MIN_PASSWORD) throw new Error(`Use ${MIN_PASSWORD} characters or more.`);
        if (new TextEncoder().encode(draft.password).length > MAX_PASSWORD) throw new Error("This password is too long.");
        setToken(await create({ ...draft, email: draft.email.trim() }));
        go("username");
        return;
      }
      if (!username.trim()) throw new Error("Type a username.");
      await api.chooseUsername(username.trim(), token);
      await onDone(token);
    },
    onError: (error) => {
      if (step === "password" && emailError(error)) go("email");
    },
  });
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (step !== "email") return submit.mutate();
    submit.reset();
    go("password");
  };
  const edit = (change: () => void) => {
    if (submit.error) submit.reset();
    change();
  };

  const common = {
    large: true,
    autoFocus: autoFocus || moved !== null,
    required: true,
    className: cn("animate-in duration-300 ease-out-soft fade-in", moved === "back" ? "slide-in-from-left-6" : "slide-in-from-right-6"),
  };
  const back = step === "password" ? () => edit(() => go("email")) : step === "email" ? (onLeave ?? null) : null;

  return (
    <form onSubmit={onSubmit} className="relative">
      <p className="absolute top-1 right-0 text-sm text-muted-foreground tabular-nums">
        {STEPS.indexOf(step) + 1} of {STEPS.length}
      </p>
      {step === "email" && (
        <Field
          {...common}
          key={step}
          label="What's your email?"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={draft.email}
          onChange={(e) => edit(() => onDraftChange({ ...draft, email: e.target.value }))}
          error={
            emailError(submit.error) && (
              <>
                {emailError(submit.error)}{" "}
                {onSignIn && isStatus(submit.error, 409) && (
                  <button type="button" onClick={onSignIn} className="rounded font-semibold text-foreground underline underline-offset-4">
                    Sign in
                  </button>
                )}
              </>
            )
          }
        />
      )}
      {step === "password" && (
        <>
          {/* Password managers save the address with the password. */}
          <input type="email" name="email" autoComplete="username" value={draft.email} readOnly hidden />
          <Field
            {...common}
            key={step}
            label="Choose a password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder={`${MIN_PASSWORD} characters or more`}
            maxLength={128}
            value={draft.password}
            onChange={(e) => edit(() => onDraftChange({ ...draft, password: e.target.value }))}
            error={submit.error?.message}
          />
        </>
      )}
      {step === "username" && (
        <Field
          {...common}
          key={step}
          label="Pick a username"
          name="username"
          autoComplete="nickname"
          placeholder="Your friends find you with it"
          maxLength={50}
          value={username}
          onChange={(e) => edit(() => setUsername(e.target.value))}
          error={isStatus(submit.error, 409) ? "This username is taken." : submit.error?.message}
        />
      )}
      {buttons({ label: step === "username" ? "Start ranking" : "Continue", busy: submit.isPending, back })}
    </form>
  );
}

/** Both fields at once: password managers fill them together. */
export function SignInForm({ draft, onDraftChange, onLeave, buttons }: FormProps & { onLeave: () => void }) {
  const submit = useMutation({
    mutationFn: () => api.login({ ...draft, email: draft.email.trim() }),
    onSuccess: (token) => session.set(token.access_token),
  });
  const edit = (change: Partial<Credentials>) => {
    if (submit.error) submit.reset();
    onDraftChange({ ...draft, ...change });
  };
  const [hasEmail] = useState(draft.email !== "");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit.mutate();
      }}
    >
      <div className="flex animate-in flex-col gap-4 duration-300 ease-out-soft fade-in slide-in-from-right-6">
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          autoFocus={!hasEmail}
          value={draft.email}
          onChange={(e) => edit({ email: e.target.value })}
          error={isStatus(submit.error, 422) && emailError(submit.error)}
          required
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          autoFocus={hasEmail}
          maxLength={128}
          value={draft.password}
          onChange={(e) => edit({ password: e.target.value })}
          error={isStatus(submit.error, 401) ? "Wrong email or password." : !isStatus(submit.error, 422) && submit.error?.message}
          required
        />
      </div>
      {buttons({ label: "Sign in", busy: submit.isPending, back: onLeave })}
    </form>
  );
}

/** Turns the guest signed in into a real account, with its playlists and rankings. */
export function ConvertGuestForm() {
  const client = useQueryClient();
  const [draft, setDraft] = useState<Credentials>({ email: "", password: "" });
  return (
    <SignUpSteps
      draft={draft}
      onDraftChange={setDraft}
      create={async (credentials) => {
        const { access_token } = await api.convertGuest(credentials);
        session.set(access_token);
        return access_token;
      }}
      onDone={() => {
        toast.success("Account created");
        return client.invalidateQueries({ queryKey: meQuery.queryKey });
      }}
      buttons={({ label, busy, back }) => (
        <div className="mt-4 flex gap-2">
          <Button type="submit" busy={busy}>
            {label}
          </Button>
          {back && (
            <Button variant="ghost" onClick={back} disabled={busy}>
              Back
            </Button>
          )}
        </div>
      )}
    />
  );
}

const isStatus = (error: Error | null, status: number) => error instanceof ApiError && error.status === status;

/** What the server refuses about the address. The browser checks the rest. */
function emailError(error: Error | null): string | null {
  if (isStatus(error, 409)) return "This email already has an account.";
  if (isStatus(error, 422)) return "Check this address. It should look like name@example.com.";
  return null;
}
