import { useMutation } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Field } from "@/components/ui/field";
import { emailError, isStatus, LEFT_BEHIND, passwordHint, passwordProblem, type Credentials } from "@choosy/shared/account";
import { api, MAX_NAME_LENGTH, session, type User } from "@choosy/shared/api";
import { phrase, t, type Phrase } from "@choosy/shared/i18n";
import { SIGN_UP_STEPS as STEPS, type SignUpStep as Step } from "@choosy/shared/sign-up";
import { cn } from "@/lib/cn";

interface FormProps {
  /** What is typed, kept by the parent. */
  draft: Credentials;
  onDraftChange: (draft: Credentials) => void;
  /** Each page places the buttons in its own way. `back` is null when there is nowhere to go back to. */
  buttons: (state: { label: string; busy: boolean; back: (() => void) | null }) => ReactNode;
}

/** The questions, then the same as plain labels, for a page that asks them in its own words. */
const QUESTIONS: Record<Step, Phrase> = { email: phrase("What's your email?"), password: phrase("Choose a password"), name: phrase("What's your name?") };
const LABELS: Record<Step, Phrase> = { email: phrase("Your email"), password: phrase("Your password"), name: phrase("Your name") };
const NAMELESS = phrase("Type a name.");

/** The server may be asleep: it wakes up while the address is typed. */
function useWake(isTyped: boolean) {
  useEffect(() => {
    if (isTyped) api.wake();
  }, [isTyped]);
}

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
  useWake(draft.email !== "");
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
        const problem = passwordProblem(draft.password);
        if (problem) throw new Error(problem);
        setToken(await create({ ...draft, email: draft.email.trim() }));
        go("name");
        return;
      }
      if (!name.trim()) throw new Error(t(NAMELESS));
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
    label: t((bare ? LABELS : QUESTIONS)[step]),
    autoFocus: autoFocus || moved !== null,
    required: true,
    className: cn("animate-in duration-300 ease-out-soft fade-in", moved === "back" ? "slide-in-from-left-6" : "slide-in-from-right-6"),
  };
  const back = step === "password" ? () => edit(() => go("email")) : step === "email" ? (onLeave ?? null) : null;

  return (
    <form onSubmit={onSubmit} className="relative">
      {!bare && (
        <p className="absolute top-1 right-0 text-sm text-muted-foreground tabular-nums">
          {t("{step} of {all}", { step: STEPS.indexOf(step) + 1, all: STEPS.length })}
        </p>
      )}
      {step === "email" && (
        <Field
          {...common}
          key={step}
          name="email"
          type="email"
          autoComplete="email"
          placeholder={t("you@example.com")}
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
                    {t("Sign in")}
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
            placeholder={passwordHint()}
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
          placeholder={bare ? undefined : t("Your friends find you with it")}
          maxLength={MAX_NAME_LENGTH}
          value={name}
          onChange={(e) => type(e.target.value, () => setName(e.target.value))}
          error={submit.error?.message}
        />
      )}
      {buttons({ label: t(step === "name" ? "Start ranking" : "Continue"), busy: submit.isPending, back })}
    </form>
  );
}

/** Both fields at once: password managers fill them together. */
export function SignInForm({ draft, onDraftChange, onLeave, onDone, buttons }: FormProps & { onLeave: () => void; onDone?: () => unknown }) {
  useWake(draft.email !== "");
  const submit = useMutation({
    mutationFn: () => api.login({ ...draft, email: draft.email.trim() }),
    onSuccess: ({ access_token, guest_came_along }) => {
      session.set(access_token);
      if (guest_came_along === false) toast.error(t(LEFT_BEHIND));
      return onDone?.();
    },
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
          label={t("Email")}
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
          label={t("Password")}
          name="password"
          type="password"
          autoComplete="current-password"
          autoFocus={hasEmail}
          maxLength={128}
          value={draft.password}
          onChange={(e) => edit({ password: e.target.value })}
          error={isStatus(submit.error, 401) ? t("Wrong email or password.") : !isStatus(submit.error, 422) && submit.error?.message}
          required
        />
      </div>
      {buttons({ label: t("Sign in"), busy: submit.isPending, back: onLeave })}
    </form>
  );
}
