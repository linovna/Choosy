import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import { SignInForm, SignUpSteps, type Credentials } from "@/components/account-form";
import { Logo } from "@/components/brand";
import { Cover } from "@/components/media";
import { Button } from "@/components/ui/button";
import { api, session } from "@/lib/api";
import { cn } from "@/lib/cn";
import { loadApp } from "@/lib/load-app";
import { coverUrl, SONGS, START, useSampleDuels, type Duels, type SampleSong, type Side } from "@/lib/sample-duels";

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
      {other === "sign-up" ? "Sign up" : "Sign in"}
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
              Back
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
      <title>Choosy</title>
      <header className="flex h-16 shrink-0 items-center justify-between px-5 sm:px-8 lg:hidden">
        <Logo life="lively" follow />
        {corner}
      </header>

      <main className="contents">
        <Duel duels={duels} onPick={pick} onApproach={take} />

        {/* What it is at the top, how to start at the bottom: the space left goes between the two. */}
        <div className={cn(MARGINS, "@container flex flex-col max-lg:pt-6 lg:pt-8 xl:pt-10")}>
          <div className="mb-12 flex h-8 items-center justify-between max-lg:hidden short:mb-8">
            <Logo life="lively" follow />
            {corner}
          </div>

          <p className="font-display text-xl leading-[1.15] font-extrabold tracking-tight text-balance sm:text-2xl lg:text-[clamp(1.25rem,min(8.3cqi,4.8dvh),2.5rem)]">
            Rank any album or public playlist from Deezer, two songs at a time.
          </p>
          <Ranking duels={duels} className={cn("max-lg:[@media(max-height:38rem)]:hidden", open && "max-lg:hidden", open === "sign-in" && "short:hidden")} />

          <section aria-label={open === "sign-in" ? "Sign in" : "Sign up"} className="mt-auto pt-6">
            {open === "sign-up" ? (
              <SignUpSteps
                {...form}
                create={async (credentials) => {
                  await api.register(credentials);
                  return (await api.login(credentials)).access_token;
                }}
                onDone={session.set}
                onSignIn={() => setOpen("sign-in")}
                autoFocus
              />
            ) : open === "sign-in" ? (
              <SignInForm {...form} />
            ) : (
              <MainButton onClick={() => setOpen("sign-up")} autoFocus={left} under={<DemoButton />}>
                Sign up
              </MainButton>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

/** Same size as the names of the songs, on the same line. */
const UNDER = "lg:text-base lg:font-medium";

/**
 * The purple button, level with the question, and the quiet one under it, level with the songs. Neither moves from one
 * step to the next.
 */
function MainButton({ under, ...props }: ComponentProps<typeof Button> & { under: ReactNode }) {
  return (
    <>
      <Button size="lg" className="mt-6 w-full max-lg:mt-4" {...props} />
      <div className="mt-3 h-10 text-center sm:mt-5 sm:-mb-2 lg:-ml-5 lg:text-left">{under}</div>
    </>
  );
}

function DemoButton() {
  const { data: demo } = useQuery({ queryKey: ["demo"], queryFn: api.demoStatus, staleTime: Infinity });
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
      {start.isPending ? "Preparing an album…" : "Try it without an account"}
    </Button>
  );
}

const QUESTION = ["This song,", "or that one?"] as const;

/** Only the pixels the screen needs. `sizes`: a cover is as wide as its column, or as high as the window. */
const bigCover = (song: SampleSong) => ({
  srcSet: [500, 800, 1000, 1400].map((size) => `${coverUrl(song, size)} ${size}w`).join(", "),
  sizes: "(min-width: 64rem) max(37vw, 100vh), max(55vw, 60vh)",
  src: coverUrl(song, 1000),
});

/** How far the seam goes past the middle, in hundredths of a half: when a cover is about to be chosen, then when it is. */
const LEAN = 7;
const WIN = 12;
/** Width of a cover: enough to reach the furthest seam. */
const WIDTH = 100 + WIN;
/** One movement: everything that follows the seam shares it. */
const GLIDE = "duration-600 ease-out-soft";

/** The product, shown rather than explained, then tried: a click on a cover answers. */
function Duel({ duels, onPick, onApproach }: { duels: Duels; onPick: (side: Side) => void; onApproach: () => void }) {
  const [leaning, setLeaning] = useState<Side | null>(null);
  // The next covers are ready before they are needed, but after the first two.
  const [loaded, setLoaded] = useState(0);
  const ready = loaded >= 2;
  useEffect(() => {
    if (!ready) return;
    for (const index of START.waiting) void Object.assign(new Image(), bigCover(SONGS[index]!)).decode?.().catch(() => {});
  }, [ready]);

  const ahead = duels.winner ?? leaning;
  const seam = ahead === null ? 0 : (duels.winner === null ? LEAN : WIN) * (ahead === 0 ? 1 : -1);
  return (
    <div className="@container relative flex min-h-56 flex-1">
      <h1 className="sr-only">{QUESTION.join(" ")}</h1>
      {([0, 1] as const).map((side) => (
        <Contender
          key={side}
          side={side}
          duels={duels}
          seam={seam}
          onPick={() => onPick(side)}
          onLean={(leans) => {
            if (leans) onApproach();
            setLeaning(leans ? side : null);
          }}
          onLoad={() => setLoaded((n) => n + 1)}
        />
      ))}
    </div>
  );
}

interface ContenderProps {
  side: Side;
  duels: Duels;
  seam: number;
  onPick: () => void;
  /** The pointer, or the keyboard, comes on this cover or leaves it. */
  onLean: (leans: boolean) => void;
  onLoad: () => void;
}

/**
 * Half of the duel, and of the question. The left cover lies over the right one, and its edge is the seam: it slides
 * while the picture inside slides back, so that the picture stays still. Only translations, scales and opacities:
 * the graphics card does them alone. The light goes down on the loser, with its words, then up on the next song.
 */
function Contender({ side, duels, seam, onPick, onLean, onLoad }: ContenderProps) {
  const { pair, replaced, winner } = duels;
  const song = SONGS[pair[side]]!;
  const lost = winner !== null && winner !== side;
  const ahead = side === 0 ? seam > 0 : seam < 0;
  const behind = seam !== 0 && !ahead;
  const slide = side === 0 ? ((seam - WIN) / WIDTH) * 100 : 0;
  return (
    <button
      type="button"
      onClick={onPick}
      onPointerEnter={(e) => e.pointerType === "mouse" && onLean(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && onLean(false)}
      onFocus={(e) => e.currentTarget.matches(":focus-visible") && onLean(true)}
      onBlur={() => onLean(false)}
      aria-label={`Prefer ${song.title} by ${song.artist}`}
      className={cn("relative flex min-w-0 flex-1 flex-col justify-end text-left focus-visible:-outline-offset-4", side === 0 && "z-10")}
    >
      {/* Out of reach of the pointer: the middle of the page always separates the two buttons. */}
      <span
        className={cn("pointer-events-none absolute inset-y-0 overflow-hidden bg-page transition-[translate] will-change-[translate]", GLIDE, side === 0 ? "left-0" : "right-0")}
        style={{ width: `${WIDTH}%`, translate: `${slide}%` }}
      >
        <span className={cn("absolute inset-0 transition-[translate] will-change-[translate]", GLIDE)} style={{ translate: `${-slide}%` }}>
          <span className={cn("absolute inset-0 transition-[scale] will-change-[scale]", GLIDE, ahead && "scale-104")}>
            {[replaced[side], pair[side]].map((index, layer) => {
              if (index === null) return null;
              const shown = SONGS[index]!;
              const current = layer === 1;
              return (
                <span
                  key={index}
                  className={cn(
                    "absolute inset-0 overflow-hidden bg-black",
                    current && replaced[side] !== null && "animate-emerge",
                  )}
                >
                  <img
                    {...bigCover(shown)}
                    alt=""
                    draggable={false}
                    fetchPriority="high"
                    onLoad={onLoad}
                    onError={(e) => {
                      e.currentTarget.hidden = true;
                      onLoad();
                    }}
                    // The small cover of the ranking, until the big one is there.
                    style={{ backgroundImage: `url(${coverUrl(shown, 250)})` }}
                    className={cn("size-full bg-cover bg-center object-cover", shown.framing)}
                  />
                  <span
                    className={cn(
                      "absolute inset-0 bg-page transition-opacity duration-400",
                      !current || lost ? "opacity-100" : behind ? "opacity-30" : "opacity-0",
                    )}
                  />
                </span>
              );
            })}
          </span>
          {/* The covers sink into the page, where the words stand. */}
          <span className="absolute -inset-x-px -bottom-px h-[max(50%,15rem)] bg-linear-to-t from-page via-page/60 via-45% to-transparent" />
        </span>
      </span>
      <span
        className={cn(MARGINS, "pointer-events-none relative w-full transition-[opacity,translate]", GLIDE, lost ? "opacity-25" : behind && "opacity-75")}
        // The words of the right follow the seam.
        style={{ translate: side === 1 ? `${seam}%` : undefined }}
      >
        <span className="block font-display text-[min(6.8cqi,5rem)] leading-none font-extrabold tracking-tight whitespace-nowrap sm:leading-12">
          {QUESTION[side]}
        </span>
        <span
          key={pair[side]}
          className={cn(
            "mt-3 block text-sm leading-5 transition-opacity duration-300 sm:mt-7 sm:truncate sm:text-base sm:leading-6",
            lost && "opacity-0",
            replaced[side] !== null && "animate-in duration-700 fade-in",
          )}
        >
          <span className="font-medium max-sm:block max-sm:truncate">{song.title}</span>{" "}
          <span className="text-foreground/70 max-sm:block max-sm:truncate">{song.artist}</span>
        </span>
      </span>
    </button>
  );
}

/** Places are fixed, with their number; covers slide from one to the other. */
function Ranking({ duels: { ranking, pair, winner }, className }: { duels: Duels; className?: string }) {
  const moving = winner === null ? null : pair[winner];
  return (
    <div className={cn("relative -mx-1.5 mt-6 h-[round((100cqi+0.75rem)/5-0.75rem,1px)]", className)} aria-hidden>
      {SONGS.map((song, i) => (
        <div
          key={i}
          className={cn("absolute top-0 left-0 w-1/5 px-1.5 transition-transform duration-500 ease-out-soft", moving === i && "z-10")}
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
  );
}
