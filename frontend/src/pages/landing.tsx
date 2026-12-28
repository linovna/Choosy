import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import { SignInForm, SignUpSteps } from "@/components/account-form";
import type { Credentials } from "@choosy/shared/account";
import { Logo } from "@/components/brand";
import { Cover } from "@/components/cover";
import type { MascotHandle } from "@/components/mascot";
import { LanguageLinks } from "@/components/language";
import { NumbersQuestion } from "@/components/numbers-question";
import { Perched } from "@/components/perched";
import { SampleDuel } from "@/components/sample-duel";
import { Button } from "@/components/ui/button";
import { api, session } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { t } from "@choosy/shared/i18n";
import { demoQuery } from "@choosy/shared/queries";
import { NUMBERS, useCompany } from "@choosy/shared/sign-up";
import { loadApp } from "@/lib/load-app";
import { SONGS, useSampleDuels, type Duels } from "@/lib/sample-duels";
import { coverUrl } from "@choosy/shared/cover-size";

/** The same margins for the two covers and the account column: everything lines up on them. */
const MARGINS = "px-5 pb-5 sm:px-8 sm:pb-8 xl:px-10 xl:pb-10";

/**
 * Three equal columns: two covers facing each other, and the account. All of them stand on the same bottom line.
 * The account is a single button, which opens the questions above itself.
 */
export function LandingPage() {
  const [open, setOpen] = useState<"sign-up" | "sign-in" | null>(null);
  const [left, setLeft] = useState(false);
  // Kept here: leaving a form must not erase what was typed.
  const [draft, setDraft] = useState<Credentials>({ email: "", password: "" });
  const { pick, take, ...duels } = useSampleDuels(open !== null);
  useEffect(() => {
    if (open) void loadApp().catch(() => {});
  }, [open]);
  const leave = () => {
    setOpen(null);
    setLeft(true);
  };
  const other = open === "sign-in" ? "sign-up" : "sign-in";
  const corner = (
    <Button variant="ghost" className="-mr-5" onClick={() => setOpen(other)}>
      {t(other === "sign-up" ? "Sign up" : "Sign in")}
    </Button>
  );
  const form = {
    draft,
    onDraftChange: setDraft,
    onLeave: leave,
    buttons: ({ label, busy, back }: { label: string; busy: boolean; back: (() => void) | null }) => (
      <MainButton
        type="submit"
        busy={busy}
        under={
          back && (
            <Button variant="ghost" className={UNDER} onClick={back} disabled={busy}>
              {t("Back")}
            </Button>
          )
        }
      >
        {label}
      </MainButton>
    ),
  };

  return (
    // Whole pixels: on a fraction, a light line shows at the edge of the covers.
    <div className="flex min-h-dvh flex-col overflow-x-clip lg:grid lg:grid-cols-[round(200vw/3,2px)_1fr]">
      <title>{"Choosy"}</title>
      <TestAccounts />
      <header className="flex h-16 shrink-0 items-center justify-between px-5 sm:px-8 lg:hidden">
        <Logo life="lively" follow />
        {corner}
      </header>

      <main className="contents">
        <SampleDuel duels={duels} onPick={pick} onApproach={take} />

        {/* What it is at the top, how to start at the bottom: the space left goes between the two. */}
        <div className={cn(MARGINS, "@container flex flex-col max-lg:pt-6 lg:pt-8 xl:pt-10")}>
          <div className="mb-12 flex h-8 items-center justify-between max-lg:hidden short:mb-8">
            <Logo life="lively" follow />
            {corner}
          </div>

          <p className="font-display text-xl leading-[1.15] font-extrabold tracking-tight text-balance sm:text-2xl lg:text-[clamp(1.25rem,min(8.3cqi,4.8dvh),2.5rem)]">
            {t("Rank any album or public playlist from Deezer, two songs at a time.")}
          </p>
          <Ranking duels={duels} className={cn("lg:min-h-0 lg:flex-1 max-lg:[@media(max-height:38rem)]:hidden", open && "max-lg:hidden lg:pb-8 [@media(max-height:54rem)]:hidden")} />

          <section aria-label={t(open === "sign-in" ? "Sign in" : "Sign up")} className="mt-auto pt-6">
            {open === "sign-up" ? (
              <SignUp form={form} onSignIn={() => setOpen("sign-in")} />
            ) : open === "sign-in" ? (
              <SignInForm {...form} />
            ) : (
              <MainButton onClick={() => setOpen("sign-up")} autoFocus={left} under={<DemoButton />}>
                {t("Sign up")}
              </MainButton>
            )}
          </section>
          {/* In the margin: what lines up with the covers stays where it is. Not beside a form, which another language would empty. */}
          {!open && <LanguageLinks className="-mb-3 pt-3 sm:-mb-6 sm:pt-2" />}
        </div>
      </main>
    </div>
  );
}

/** The questions, in the company of the eyes: the first real meeting with them. */
function SignUp({ form, onSignIn }: { form: Pick<ComponentProps<typeof SignUpSteps>, "draft" | "onDraftChange" | "onLeave" | "buttons">; onSignIn: () => void }) {
  const eyes = useRef<MascotHandle>(null);
  const { onDone, onPoint, ...company } = useCompany(eyes);
  // The app opens once the last question is answered.
  const [made, setMade] = useState<{ token: string; name: string } | null>(null);
  return (
    <>
      <Perched eyes={eyes} onPoint={onPoint} className="h-14 lg:h-16" />
      <div className="border-t border-foreground/20 pt-5">
        {made ? (
          <div className="animate-in duration-300 ease-out-soft fade-in slide-in-from-right-6">
            <h2 className="text-2xl leading-tight wrap-break-word">
              {t("Nice to meet you, <b>{name}</b>", { name: made.name, b: (name) => <span className="text-primary-text">{name}</span> })}
            </h2>
            <p className="mt-2 text-muted-foreground">{t(NUMBERS.question)}</p>
            <NumbersQuestion onAnswer={() => session.set(made.token)} className="mt-6" />
          </div>
        ) : (
          <SignUpSteps
            {...form}
            {...company}
            create={async (credentials) => (await api.register(credentials)).access_token}
            onDone={(token, user) => {
              setMade({ token, name: user.username });
              onDone();
            }}
            onSignIn={onSignIn}
            autoFocus
          />
        )}
      </div>
    </>
  );
}

/** As wide as the main button, and centred like it. Same size as the names of the songs, on the same line. */
const UNDER = "w-full lg:text-base lg:font-medium";

/**
 * The purple button, level with the question, and the quiet one under it, level with the songs. Neither moves from one
 * step to the next.
 */
function MainButton({ under, ...props }: ComponentProps<typeof Button> & { under: ReactNode }) {
  return (
    <>
      <Button size="lg" className="mt-6 w-full max-lg:mt-4" {...props} />
      <div className="mt-3 h-10 sm:mt-5 sm:-mb-2">{under}</div>
    </>
  );
}

const useDemoStatus = () => useQuery(demoQuery).data;

/** In test mode only. Above the page, so that the page itself looks the same as in production. */
function TestAccounts() {
  const names = useDemoStatus()?.test_accounts ?? [];
  const signIn = useMutation({
    mutationFn: (username: string) => {
      void loadApp().catch(() => {});
      return api.testLogin(username);
    },
    onSuccess: (token) => session.set(token.access_token),
    onError: (error) => toast.error(error.message),
  });
  if (!names.length) return null;
  return (
    <div role="group" aria-label={t("Test accounts")} className="fixed top-19 left-1/2 z-50 flex -translate-x-1/2 gap-1 rounded-full bg-page p-1 lg:top-3 lg:left-1/3">
      {names.map((name) => (
        <Button
          key={name}
          size="sm"
          variant="secondary"
          onClick={() => signIn.mutate(name)}
          busy={signIn.isPending && signIn.variables === name}
          disabled={signIn.isPending}
        >
          {name}
        </Button>
      ))}
    </div>
  );
}

function DemoButton() {
  const demo = useDemoStatus();
  const start = useMutation({
    mutationFn: () => {
      void loadApp().catch(() => {});
      return api.startDemo();
    },
    onSuccess: (token) => session.set(token.access_token),
    onError: (error) => toast.error(error.message),
  });
  if (!demo?.enabled) return null;
  return (
    <Button variant="ghost" className={UNDER} onClick={() => start.mutate()} busy={start.isPending}>
      {t(start.isPending ? "Preparing an album…" : "Try it without an account")}
    </Button>
  );
}

/** Places are fixed, with their number; songs slide from one to the other. A list in the column, a row of covers on small screens. */
function Ranking({ duels: { ranking, last }, className }: { duels: Duels; className?: string }) {
  const moving = last && last.pair[last.winner];
  return (
    <div aria-hidden className={className}>
      <div className="relative mt-6 h-full max-h-[27.5rem] max-lg:hidden">
        {SONGS.map((song, i) => (
          <div
            key={i}
            className={cn("absolute inset-x-0 top-0 h-1/5 transition-transform duration-600 ease-out-soft", moving === i && "z-10")}
            style={{ transform: `translateY(${ranking.indexOf(i) * 100}%)` }}
          >
            <div className={cn("flex h-full items-center gap-4 py-1.5 pl-8", moving === i && "bg-page")}>
              <Cover src={coverUrl(song, 250)} className="h-full rounded-lg" />
              <div className="min-w-0 flex-1 leading-snug">
                <p className="truncate font-medium">{song.title}</p>
                <p className="truncate text-sm text-muted-foreground">{song.artist}</p>
              </div>
            </div>
          </div>
        ))}
        <div className="pointer-events-none absolute inset-0 z-20 grid grid-rows-5">
          {ranking.map((_, place) => (
            <span key={place} className="flex items-center text-sm font-semibold text-muted-foreground tabular-nums">
              {place + 1}
            </span>
          ))}
        </div>
      </div>

      <div className="relative -mx-1.5 mt-6 h-[round((100cqi+0.75rem)/5-0.75rem,1px)] lg:hidden">
        {SONGS.map((song, i) => (
          <div
            key={i}
            className={cn("absolute top-0 left-0 w-1/5 px-1.5 transition-transform duration-600 ease-out-soft", moving === i && "z-10")}
            style={{ transform: `translateX(${ranking.indexOf(i) * 100}%)` }}
          >
            <Cover src={coverUrl(song, 250)} className="w-full rounded-lg" />
          </div>
        ))}
        <div className="absolute inset-0 z-20 grid grid-cols-5 text-sm leading-none font-semibold tabular-nums">
          {ranking.map((_, place) => (
            <span key={place} className="mx-1.5 flex items-end rounded-lg bg-linear-to-t from-page/85 to-transparent to-60% p-2">
              {place + 1}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
