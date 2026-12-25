import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { useQueryClient } from "@tanstack/react-query";
import { XIcon } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { SignInForm, SignUpSteps, STEPS, type Step } from "@/components/account-form";
import { COMES_ALONG, type Credentials } from "@choosy/shared/account";
import { BigMascot, type MascotHandle } from "@/components/mascot";
import { Button } from "@/components/ui/button";
import { DialogBackdrop } from "@/components/ui/dialog";
import { api, session } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import type { Gaze, Mood } from "@choosy/shared/mascot";
import { BACK_OUT, between, reducedMotion } from "@/lib/motion";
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

const WORDS: Record<Step, { title: string; text: string; leave?: string }> = {
  email: { title: "Stay with us?", text: "With an account, your rankings stay too." },
  password: { title: "Now, a password", text: "Go ahead, nobody's looking.", leave: "Back" },
  name: { title: "And you are?", text: "Your friends will find you by this name.", leave: "Later" },
};
const WELCOME_BACK = { title: "Welcome back", text: COMES_ALONG };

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
  const { onStep, onType, onRefused, onDone } = useCompany(eyes);

  const words = isKnown ? WELCOME_BACK : name === null ? WORDS[step] : { title: "Nice to meet you,", text: "Your rankings are here to stay." };

  return (
    <>
      <Perched eyes={eyes} />
      <div className="relative min-h-0 overflow-y-auto rounded-3xl bg-popover p-6 text-center shadow-2xl ring-1 ring-foreground/10 sm:px-8 sm:pt-8">
        {name === null && !isKnown && <Progress step={step} />}
        <div key={isKnown ? "known" : (name ?? step)} className="animate-in duration-300 ease-out-soft fade-in slide-in-from-bottom-2">
          <DialogPrimitive.Title className="line-clamp-3 text-3xl leading-tight wrap-break-word">
            {words.title} {name !== null && <span className="block text-primary-text">{name}</span>}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-2 text-muted-foreground">{words.text}</DialogPrimitive.Description>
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
                    Back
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
                    {step === "name" ? "That's me" : label}
                  </Button>
                  {WORDS[step].leave && (
                    <Button variant="ghost" onClick={back ?? onClose} disabled={busy}>
                      {WORDS[step].leave}
                    </Button>
                  )}
                </div>
              )}
            />
          </div>
        ) : (
          <Button size="lg" className="mt-8 w-full" onClick={onClose} autoFocus>
            Keep ranking
          </Button>
        )}
        <DialogPrimitive.Close render={<Button variant="ghost" size="icon-sm" className="absolute top-4 right-4" />} aria-label="Close">
          <XIcon />
        </DialogPrimitive.Close>
      </div>
    </>
  );
}

function Progress({ step }: { step: Step }) {
  const current = STEPS.indexOf(step);
  return (
    <div className="mb-5 flex justify-center gap-1.5" role="img" aria-label={`Step ${current + 1} of ${STEPS.length}`}>
      {STEPS.map((s, i) => (
        <span key={s} className={cn("h-1.5 rounded-full transition-all duration-300 ease-out-soft", i === current ? "w-6" : "w-1.5", i <= current ? "bg-primary" : "bg-foreground/15")} />
      ))}
    </div>
  );
}

/** Milliseconds: the eyes peep over the edge, then climb on it. */
const CLIMB = 1100;

/** The eyes come up from behind the window and stand on its top edge, like those of the visits. */
function Perched({ eyes }: { eyes: RefObject<MascotHandle | null> }) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reducedMotion()) return;
    const y = (percent: number) => `translateY(${percent}%)`;
    const climb = body.current?.animate?.(
      [
        { transform: y(110), easing: BACK_OUT },
        { transform: y(52), offset: 0.3 },
        { transform: y(52), offset: 0.62, easing: BACK_OUT },
        { transform: y(8) },
      ],
      { duration: CLIMB, delay: 120, fill: "backwards" },
    );
    return () => climb?.cancel();
  }, []);
  return (
    <div className="pointer-events-none relative z-10 h-18 shrink-0 [clip-path:inset(-8rem_-8rem_0)] sm:h-28 sm:short:h-18" aria-hidden>
      {/* 8% is the empty margin of the symbol: the eyes stand on the edge. */}
      <div ref={body} className="flex h-full justify-center" style={{ transform: "translateY(8%)" }}>
        <BigMascot ref={eyes} className="pointer-events-auto block h-full" />
      </div>
    </div>
  );
}

const PERSON: Gaze = [0, -0.05];
/** The end of what is typed, from the left of the field to its right. */
const caret = (length: number): Gaze => [-0.7 + Math.min(1, length / 28) * 1.4, 0.72];
/** How long without typing before the eyes do something, in ms. */
const PATIENCE = 4500;

/** The eyes follow the pointer: nothing takes them away from it before it has been still for this long, in ms. */
const STILL = 2000;

/**
 * What the eyes do meanwhile: they follow the pointer, ask for the account, read what is typed, shut for the password with a peek now
 * and then, and are delighted at each answer. When nothing is typed for a while, they cannot wait.
 */
function useCompany(eyes: RefObject<MascotHandle | null>) {
  const step = useRef<Step | null>("email");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const pointed = useRef(-Infinity);
  /** The first `plead`, when the window opens, waits for nothing. */
  const asked = useRef(false);

  const playIn = (ms: number, mood: Mood) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const impatient = mood === "eager" || (mood === "plead" && asked.current);
      if (impatient && performance.now() - pointed.current < STILL) return playIn(STILL, mood);
      asked.current = true;
      eyes.current?.play(mood);
      if (step.current === "password") playIn(between(5000, 9000), "peek");
      else if (step.current) playIn(between(7000, 11000), mood === "eager" ? "plead" : "eager");
    }, ms);
  };
  const start = useRef(playIn);

  useEffect(() => {
    eyes.current?.hold(PERSON);
    start.current(CLIMB + 250, "plead");
    const move = () => void (pointed.current = performance.now());
    window.addEventListener("pointermove", move);
    return () => {
      window.removeEventListener("pointermove", move);
      clearTimeout(timer.current);
    };
  }, [eyes]);

  return {
    onStep: (to: Step, moved: "forward" | "back") => {
      step.current = to;
      eyes.current?.shut(to === "password");
      eyes.current?.hold(to === "password" ? caret(0) : PERSON, true);
      if (moved === "forward") eyes.current?.play("delight");
      playIn(PATIENCE, to === "password" ? "peek" : "eager");
    },
    onType: (length: number) => {
      eyes.current?.hold(caret(length), true);
      playIn(PATIENCE, step.current === "password" ? "peek" : "eager");
    },
    onRefused: () => eyes.current?.play("startle"),
    onDone: () => {
      step.current = null;
      eyes.current?.hold(PERSON, true);
      eyes.current?.play("delight");
      playIn(1900, "wink");
    },
  };
}
