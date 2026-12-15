import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AccountDialog, type AccountMode } from "@/components/account-dialog";
import { Logo } from "@/components/brand";
import { Cover } from "@/components/media";
import { Button } from "@/components/ui/button";
import { api, session, type DemoSample } from "@/lib/api";
import { cn } from "@/lib/cn";
import { plural } from "@/lib/format";
import { ranked, useSampleRanking, type SampleRanking } from "@/lib/sample-ranking";

type Song = { title: string; artist: string; cover_url: string | null };
type Sample = { playlist_title: string; tracks: Song[] };

/** Shown when there is no demo playlist, or when Deezer does not answer. */
const CLASSICS: Sample = {
  playlist_title: "Classics",
  tracks: [
    { title: "Clair de lune", artist: "Claude Debussy", cover_url: null },
    { title: "Gymnopédie No. 1", artist: "Erik Satie", cover_url: null },
    { title: "Boléro", artist: "Maurice Ravel", cover_url: null },
    { title: "Für Elise", artist: "Ludwig van Beethoven", cover_url: null },
    { title: "Summer", artist: "Antonio Vivaldi", cover_url: null },
    { title: "Habanera", artist: "Georges Bizet", cover_url: null },
    { title: "Nocturne No. 2", artist: "Frédéric Chopin", cover_url: null },
  ],
};

const usable = (sample: DemoSample | undefined): Sample => (sample && sample.tracks.length >= 4 ? sample : CLASSICS);

/** The product itself: a duel on the left, the ranking it produces on the right. */
export function LandingPage() {
  const sample = useQuery({ queryKey: ["demo", "sample"], queryFn: api.demoSample, staleTime: Infinity, retry: false });
  if (sample.isPending) return <div className="min-h-dvh bg-primary" aria-busy="true" aria-label="Loading" />;
  return <Landing sample={usable(sample.data)} />;
}

function Landing({ sample }: { sample: Sample }) {
  const [hold, setHold] = useState(false);
  const { pick, ...ranking } = useSampleRanking(sample.tracks.length, hold);
  const [account, setAccount] = useState<{ open: boolean; mode: AccountMode }>({ open: false, mode: "sign-in" });
  const openAccount = (mode: AccountMode) => setAccount({ open: true, mode });

  return (
    <div className="relative grid min-h-dvh lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <title>Music Rankings</title>

      <header className="absolute inset-x-0 top-0 flex items-center justify-between p-5 max-lg:[--color-ring:#fff] sm:px-10 sm:py-7">
        <Logo onPrimary />
        <div className="flex gap-2">
          <Button variant="ghost" className="text-foreground" onClick={() => openAccount("sign-in")}>
            Sign in
          </Button>
          <Button variant="secondary" className="max-lg:hidden" onClick={() => openAccount("sign-up")}>
            Create account
          </Button>
        </div>
      </header>

      <main className="flex flex-col justify-center bg-primary px-5 pt-24 pb-8 [--color-ring:#fff] sm:px-10 lg:pb-10">
        <h1 className="text-[clamp(2.75rem,5.6vw,6rem)] leading-[0.95]">
          This song,
          <br />
          or that one?
        </h1>
        <p className="mt-4 text-lg leading-snug">Pick your favourite: every answer reorders the ranking.</p>
        <Duel
          songs={sample.tracks}
          ranking={ranking}
          onPick={pick}
          onHold={setHold}
        />
        <Start onSignUp={() => openAccount("sign-up")} />
      </main>

      <Ranking sample={sample} ranking={ranking} />

      <AccountDialog
        {...account}
        onOpenChange={(open) => setAccount((a) => ({ ...a, open }))}
        onModeChange={(mode) => setAccount((a) => ({ ...a, mode }))}
      />
    </div>
  );
}

interface DuelProps {
  songs: Song[];
  ranking: SampleRanking;
  onPick: (song: number) => void;
  onHold: (hold: boolean) => void;
}

function Duel({ songs, ranking: { pair, last }, onPick, onHold }: DuelProps) {
  return (
    <div
      className="mt-6 grid max-w-[min(52rem,max(20rem,calc((100dvh-30rem)*2)))] grid-cols-2 gap-3 sm:gap-5"
      onPointerEnter={() => onHold(true)}
      onPointerLeave={() => onHold(false)}
      onFocus={() => onHold(true)}
      onBlur={() => onHold(false)}
    >
      {pair.map((index, side) => {
        const song = songs[index]!;
        return (
          <button
            // By side: the focus stays in place when the next pair comes.
            key={side}
            type="button"
            onClick={() => onPick(index)}
            aria-label={`Prefer ${song.title} by ${song.artist}`}
            className={cn(
              "min-w-0 rounded-2xl text-left transition duration-300 ease-out-soft focus-visible:outline-offset-4 pointer-fine:hover:-translate-y-1",
              last?.loser === index && "scale-[0.96] opacity-40",
            )}
          >
            <Artwork
              song={song}
              className={cn("w-full rounded-2xl transition-shadow", last?.winner === index && "ring-4 ring-foreground")}
            />
            <span className="mt-3 block truncate font-display text-lg font-extrabold tracking-tight sm:text-xl">{song.title}</span>
            <span className="block truncate">{song.artist}</span>
          </button>
        );
      })}
    </div>
  );
}

function Start({ onSignUp }: { onSignUp: () => void }) {
  const { data: demo } = useQuery({ queryKey: ["demo"], queryFn: api.demoStatus, staleTime: Infinity });
  const start = useMutation({ mutationFn: api.startDemo, onSuccess: (t) => session.set(t.access_token) });

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        {demo?.enabled && (
          <Button variant="light" size="lg" onClick={() => start.mutate()} busy={start.isPending}>
            {start.isPending ? "Preparing a playlist…" : "Try it without an account"}
          </Button>
        )}
        <p className="max-w-64 leading-snug">
          {demo?.enabled ? "Or " : ""}
          <button type="button" onClick={onSignUp} className="rounded font-semibold underline underline-offset-4">
            {demo?.enabled ? "create an account" : "Create an account"}
          </button>{" "}
          to rank your own Deezer playlists.
        </p>
      </div>
      {start.error && (
        <p role="alert" className="mt-4 max-w-md rounded-xl bg-page px-3.5 py-2.5 text-sm text-destructive">
          {start.error.message}
        </p>
      )}
    </div>
  );
}

/** Places are fixed, songs slide from one to the other. */
function Ranking({ sample, ranking: { ratings, pair, last, duels, mine } }: { sample: Sample; ranking: SampleRanking }) {
  const order = ranked(ratings);
  const count = sample.tracks.length;
  return (
    <section className="flex flex-col px-5 pt-8 pb-8 sm:px-10 lg:pt-28 lg:pb-10">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="truncate text-2xl">{mine ? `Your ${sample.playlist_title}` : sample.playlist_title}</h2>
        <p className="shrink-0 text-muted-foreground tabular-nums">{plural(duels, "duel")}</p>
      </div>
      <p className="sr-only">
        {order.map((i, place) => `${place + 1}. ${sample.tracks[i]!.title}`).join(", ")}
      </p>
      <div className="mt-4 flex min-h-112 flex-1 gap-3 sm:gap-5" aria-hidden>
        <div className="grid w-6 sm:w-8" style={{ gridTemplateRows: `repeat(${count}, 1fr)` }}>
          {order.map((_, place) => (
            <span
              key={place}
              className={cn(
                "self-center font-display text-2xl font-extrabold tabular-nums sm:text-3xl",
                place > 0 && "text-muted-foreground",
              )}
            >
              {place + 1}
            </span>
          ))}
        </div>
        <div className="relative flex-1">
          {sample.tracks.map((song, i) => {
            const change = last?.winner === i ? last.gain : last?.loser === i ? -last.gain : 0;
            return (
              <div
                key={i}
                className={cn(
                  "absolute inset-x-0 top-0 py-1 transition-transform duration-700 ease-out-soft",
                  last?.winner === i && "z-10",
                )}
                style={{ height: `${100 / count}%`, transform: `translateY(${order.indexOf(i) * 100}%)` }}
              >
                <div
                  className={cn(
                    "flex h-full items-center gap-4 rounded-xl p-2 pr-4 transition-colors duration-300",
                    last?.winner === i ? "bg-primary" : pair.includes(i) ? "bg-elevated" : "bg-page",
                  )}
                >
                  <Artwork song={song} className="h-full max-h-20 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold sm:text-lg sm:leading-snug">{song.title}</p>
                    <p className={cn("truncate text-sm", last?.winner !== i && "text-muted-foreground")}>{song.artist}</p>
                  </div>
                  <p className="text-right font-semibold tabular-nums sm:text-lg">
                    {change !== 0 && (
                      <span className="mr-2 text-sm font-medium">{`${change > 0 ? "+" : "−"}${Math.abs(Math.round(change))}`}</span>
                    )}
                    {Math.round(ratings[i]!)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const FLAT_COLORS = ["#ffd23f", "#ff6b4a", "#3ddc97", "#4aa8ff", "#ff8fc7", "#f4f1ea", "#16b8b0"];

/** The cover, or the first letter on a flat colour. */
function Artwork({ song, className }: { song: Song; className?: string }) {
  if (song.cover_url) return <Cover src={song.cover_url} className={className} />;
  const color = FLAT_COLORS[(song.title.length + song.artist.length) % FLAT_COLORS.length];
  return (
    <span
      className={cn("@container grid aspect-square place-items-center overflow-hidden text-page", className)}
      style={{ backgroundColor: color }}
      aria-hidden
    >
      <span className="font-display text-[60cqw] leading-none font-extrabold">{song.title[0]}</span>
    </span>
  );
}
