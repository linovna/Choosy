import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { Field } from "@/components/ui/field";
import { api, ApiError, MAX_NAME_LENGTH, session, type User } from "@/lib/api";
import { cn } from "@/lib/cn";

export type Credentials = { email: string; password: string };

interface FormProps {
  /** What is typed, kept by the parent. */
  draft: Credentials;
  onDraftChange: (draft: Credentials) => void;
  /** Each page places the buttons in its own way. `back` is null when there is nowhere to go back to. */
  buttons: (state: { label: string; busy: boolean; back: (() => void) | null }) => ReactNode;
}

export type Step = "email" | "password" | "name";
export const STEPS: Step[] = ["email", "password", "name"];
/** The questions, then the same as plain labels, for a page that asks them in its own words. */
const QUESTIONS: Record<Step, string> = { email: "What's your email?", password: "Choose a password", name: "What's your name?" };
const LABELS: Record<Step, string> = { email: "Your email", password: "Your password", name: "Your name" };
const MIN_PASSWORD = 8;
/** In bytes, like the server: an accent takes two. */
const MAX_PASSWORD = 72;

interface SignUpStepsProps extends FormProps {
  /** Creates the account and gives its token. */
  create: (credentials: Credentials) => Promise<string>;
  onDone: (token: string, user: User) => unknown;
  /** Going back from the first step. */
  onLeave?: () => void;
  /** Offered when the address already has an account. */
  onSignIn?: () => void;
  /** Puts the focus in the first field at once. The next ones always get it. */
  autoFocus?: boolean;
  /** The page shows the questions and the progress itself: only the fields are left here. */
  bare?: boolean;
  onStep?: (step: Step, moved: "forward" | "back") => void;
  /** Something is being typed, `length` characters so far. */
  onType?: (length: number) => void;
  onRefused?: () => void;
}

/**
 * One question at a time: email, password, name. The account exists once the password is given: an address already
 * taken is known at the first question, and leaving there loses nothing but the choice of the name.
 */
export function SignUpSteps({ draft, onDraftChange, create, onDone, onLeave, onSignIn, autoFocus, bare, onStep, onType, onRefused, buttons }: SignUpStepsProps) {
  const [step, setStep] = useState<Step>("email");
  const [moved, setMoved] = useState<"forward" | "back" | null>(null);
  const [name, setName] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const go = (to: Step) => {
    const way = STEPS.indexOf(to) > STEPS.indexOf(step) ? "forward" : "back";
    setMoved(way);
    setStep(to);
    onStep?.(to, way);
  };

  const submit = useMutation({
    mutationFn: async () => {
      if (step === "email") {
        await api.checkEmail(draft.email.trim());
        go("password");
        return;
      }
      if (token === null) {
        if (draft.password.length < MIN_PASSWORD) throw new Error(`Use ${MIN_PASSWORD} characters or more.`);
        if (new TextEncoder().encode(draft.password).length > MAX_PASSWORD) throw new Error("This password is too long.");
        setToken(await create({ ...draft, email: draft.email.trim() }));
        go("name");
        return;
      }
      if (!name.trim()) throw new Error("Type a name.");
      await onDone(token, await api.chooseName(name.trim(), token));
    },
    onError: (error) => {
      // Checked at the first step, but someone may have taken it since.
      if (step === "password" && emailError(error)) go("email");
      onRefused?.();
    },
  });
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit.mutate();
  };
  const edit = (change: () => void) => {
    if (submit.error) submit.reset();
    change();
  };
  const type = (value: string, change: () => void) => {
    edit(change);
    onType?.(value.length);
  };

  const common = {
    large: !bare,
    label: (bare ? LABELS : QUESTIONS)[step],
    autoFocus: autoFocus || moved !== null,
    required: true,
    className: cn("animate-in duration-300 ease-out-soft fade-in", moved === "back" ? "slide-in-from-left-6" : "slide-in-from-right-6"),
  };
  const back = step === "password" ? () => edit(() => go("email")) : step === "email" ? (onLeave ?? null) : null;

  return (
    <form onSubmit={onSubmit} className="relative">
      {!bare && (
        <p className="absolute top-1 right-0 text-sm text-muted-foreground tabular-nums">
          {STEPS.indexOf(step) + 1} of {STEPS.length}
        </p>
      )}
      {step === "email" && (
        <Field
          {...common}
          key={step}
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={draft.email}
          // What is being checked is what the account will have.
          readOnly={submit.isPending}
          onChange={(e) => type(e.target.value, () => onDraftChange({ ...draft, email: e.target.value }))}
          error={
            submit.error && (
              <>
                {emailError(submit.error) ?? submit.error.message}{" "}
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
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder={`${MIN_PASSWORD} characters or more`}
            maxLength={128}
            value={draft.password}
            onChange={(e) => type(e.target.value, () => onDraftChange({ ...draft, password: e.target.value }))}
            error={submit.error?.message}
          />
        </>
      )}
      {step === "name" && (
        <Field
          {...common}
          key={step}
          name="name"
          autoComplete="nickname"
          placeholder={bare ? undefined : "Your friends find you with it"}
          maxLength={MAX_NAME_LENGTH}
          value={name}
          onChange={(e) => type(e.target.value, () => setName(e.target.value))}
          error={isStatus(submit.error, 409) ? "This name is taken." : submit.error?.message}
        />
      )}
      {buttons({ label: step === "name" ? "Start ranking" : "Continue", busy: submit.isPending, back })}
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

const isStatus = (error: Error | null, status: number) => error instanceof ApiError && error.status === status;

/** What the server refuses about the address. The browser checks the rest. */
function emailError(error: Error | null): string | null {
  if (isStatus(error, 409)) return "This email already has an account.";
  if (isStatus(error, 422)) return "Check this address. It should look like name@example.com.";
  return null;
}
