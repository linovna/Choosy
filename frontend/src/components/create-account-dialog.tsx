import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { useQueryClient } from "@tanstack/react-query";
import { XIcon } from "lucide-react";
import { useRef, useState } from "react";
import { NUMBERS, SIGN_UP_STEPS as STEPS, useCompany, type SignUpStep as Step } from "@choosy/shared/sign-up";
import { SignInForm, SignUpSteps } from "@/components/account-form";
import { COMES_ALONG, type Credentials } from "@choosy/shared/account";
import type { MascotHandle } from "@/components/mascot";
import { NumbersQuestion } from "@/components/numbers-question";
import { Perched } from "@/components/perched";
import { Button } from "@/components/ui/button";
import { DialogBackdrop } from "@/components/ui/dialog";
import { api, session } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { phrase, t, type Phrase } from "@choosy/shared/i18n";
import { meQuery } from "@choosy/shared/queries";

interface CreateAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The account exists and is signed in, even if its name comes later. */
  onCreated?: () => unknown;
  /** They had an account already, and what the guest did is there now: the rankings on screen may have joined others. */
  onSignedIn?: () => void;
}

/** Turns the guest signed in into a real account, with its playlists and rankings, in the company of the eyes. Signs in instead when the address already has one. */
export function CreateAccountDialog({ open, onOpenChange, onCreated, onSignedIn }: CreateAccountDialogProps) {
  // Kept here: closing the window by accident must not erase what was typed.
  const [draft, setDraft] = useState<Credentials>({ email: "", password: "" });
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange} disablePointerDismissal>
      <DialogPrimitive.Portal>
        <DialogBackdrop />
        {/* High on a phone: the keyboard takes the bottom. Held by its top: the eyes must not move with the height of the content. */}
        <DialogPrimitive.Popup className="fixed inset-x-4 top-4 z-50 mx-auto flex max-h-[calc(100dvh-2rem)] max-w-sm flex-col duration-200 ease-out-soft outline-none data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-bottom-6 sm:top-[max(1rem,calc(50dvh-15.5rem))]">
          <Conversation draft={draft} onDraftChange={setDraft} onClose={() => onOpenChange(false)} onCreated={onCreated} onSignedIn={onSignedIn} />
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

const WORDS: Record<Step, { title: Phrase; text: Phrase; leave?: Phrase }> = {
  email: { title: phrase("Stay with us?"), text: phrase("With an account, your rankings stay too.") },
  password: { title: phrase("Now, a password"), text: phrase("Go ahead, nobody's looking."), leave: phrase("Back") },
  name: { title: phrase("And you are?"), text: phrase("Your friends will find you by this name."), leave: phrase("Later") },
};
const WELCOME_BACK = { title: phrase("Welcome back"), text: COMES_ALONG };

interface ConversationProps {
  draft: Credentials;
  onDraftChange: (draft: Credentials) => void;
  onClose: () => void;
  onCreated?: () => unknown;
  onSignedIn?: () => void;
}

function Conversation({ draft, onDraftChange, onClose, onCreated, onSignedIn }: ConversationProps) {
  const client = useQueryClient();
  const eyes = useRef<MascotHandle>(null);
  const [step, setStep] = useState<Step>("email");
  const [name, setName] = useState<string | null>(null);
  const [isKnown, setKnown] = useState(false);
  const { onPoint, onStep, onType, onRefused, onDone } = useCompany(eyes);

  const words = isKnown ? WELCOME_BACK : WORDS[step];

  return (
    <>
      <Perched eyes={eyes} onPoint={onPoint} className="sm:h-28 sm:short:h-18" />
      <div className="relative min-h-0 overflow-y-auto rounded-3xl bg-popover p-6 text-center shadow-2xl ring-1 ring-foreground/10 sm:px-8 sm:pt-8">
        {name === null && !isKnown && <Progress step={step} />}
        <div key={isKnown ? "known" : (name ?? step)} className="animate-in duration-300 ease-out-soft fade-in slide-in-from-bottom-2">
          <DialogPrimitive.Title className="line-clamp-3 text-3xl leading-tight wrap-break-word">
            {name === null ? t(words.title) : t("Nice to meet you, <b>{name}</b>", { name, b: (name) => <span className="block text-primary-text">{name}</span> })}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-2 text-muted-foreground">{t(name === null ? words.text : NUMBERS.question)}</DialogPrimitive.Description>
        </div>
        {isKnown ? (
          <div className="mt-6 text-left">
            <SignInForm
              draft={draft}
              onDraftChange={onDraftChange}
              onLeave={() => {
                setKnown(false);
                onStep("email", "back");
              }}
              onDone={() => {
                onClose();
                onSignedIn?.();
                void client.resetQueries();
              }}
              buttons={({ label, busy, back }) => (
                <div className="mt-5 flex flex-col gap-2">
                  <Button type="submit" size="lg" busy={busy}>
                    {label}
                  </Button>
                  <Button variant="ghost" onClick={back ?? undefined} disabled={busy}>
                    {t("Back")}
                  </Button>
                </div>
              )}
            />
          </div>
        ) : name === null ? (
          <div className="mt-6 text-left">
            <SignUpSteps
              bare
              draft={draft}
              onDraftChange={onDraftChange}
              create={async (credentials) => {
                const { access_token } = await api.convertGuest(credentials);
                session.set(access_token);
                // From here on it is a real account, even if the window is closed before the name.
                void client.invalidateQueries({ queryKey: meQuery.queryKey });
                void onCreated?.();
                return access_token;
              }}
              onStep={(to, moved) => {
                setStep(to);
                onStep(to, moved);
              }}
              onSignIn={() => {
                setKnown(true);
                onStep("password", "forward");
              }}
              onType={onType}
              onRefused={onRefused}
              onDone={(_, user) => {
                client.setQueryData(meQuery.queryKey, user);
                setName(user.username);
                onDone();
              }}
              buttons={({ label, busy, back }) => (
                <div className="mt-5 flex flex-col gap-2">
                  <Button type="submit" size="lg" busy={busy}>
                    {step === "name" ? t("That's me") : label}
                  </Button>
                  {WORDS[step].leave && (
                    <Button variant="ghost" onClick={back ?? onClose} disabled={busy}>
                      {t(WORDS[step].leave)}
                    </Button>
                  )}
                </div>
              )}
            />
          </div>
        ) : (
          <NumbersQuestion onAnswer={onClose} className="mt-6" />
        )}
        <DialogPrimitive.Close render={<Button variant="ghost" size="icon-sm" className="absolute top-4 right-4" />} aria-label={t("Close")}>
          <XIcon />
        </DialogPrimitive.Close>
      </div>
    </>
  );
}

function Progress({ step }: { step: Step }) {
  const current = STEPS.indexOf(step);
  return (
    <div className="mb-5 flex justify-center gap-1.5" role="img" aria-label={t("Step {step} of {all}", { step: current + 1, all: STEPS.length })}>
      {STEPS.map((s, i) => (
        <span key={s} className={cn("h-1.5 rounded-full transition-all duration-300 ease-out-soft", i === current ? "w-6" : "w-1.5", i <= current ? "bg-primary" : "bg-foreground/15")} />
      ))}
    </div>
  );
}
