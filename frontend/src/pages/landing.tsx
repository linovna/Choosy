import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ACCOUNT_TITLES, AccountForm, type AccountMode } from "@/components/account-form";
import { Logo } from "@/components/brand";
import { Cover } from "@/components/media";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { api, session } from "@/lib/api";
import { cn } from "@/lib/cn";
import { ranked, useSampleRanking } from "@/lib/sample-ranking";

type Song = { title: string; cover_url: string | null };

const SONGS = 5;
/** Shown when there is no demo playlist, or when Deezer does not answer. */
const CLASSICS: Song[] = ["Clair de lune", "Gymnopédie No. 1", "Boléro", "Für Elise", "Habanera"].map((title) => ({
  title,
  cover_url: null,
}));

/**
 * Fills the window exactly: sizes follow its height, and the ranking gives up its space first.
 * Small screens have no room for the form, so two buttons open it in a dialog.
 */
export function LandingPage() {
  const [mode, setMode] = useState<AccountMode>("sign-up");
  const [dialog, setDialog] = useState(false);
  const openDialog = (next: AccountMode) => {
    setMode(next);
    setDialog(true);
  };
  const sample = useQuery({ queryKey: ["demo", "sample"], queryFn: api.demoSample, staleTime: Infinity, retry: false });
  const songs = sample.data && sample.data.tracks.length >= SONGS ? sample.data.tracks.slice(0, SONGS) : CLASSICS;

  return (
    <div className="h-dvh bg-[radial-gradient(60rem_40rem_at_15%_10%,--alpha(var(--color-primary)/35%),transparent_70%)]">
      <title>Music Rankings</title>
      <div className="mx-auto flex h-full max-w-6xl flex-col px-5 sm:px-8">
        <header className="flex h-16 shrink-0 items-center sm:h-20 short:h-14">
          <Logo />
        </header>
        <main className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-20 pb-6 lg:grid-cols-[minmax(0,1.15fr)_24rem] lg:pb-12 short:pb-5">
          <div className="flex min-h-0 flex-col justify-center">
            <h1 className="shrink-0 text-[clamp(2.25rem,min(12vw,9.5dvh),4.5rem)] leading-[1.02]">
              This song,
              <br />
              or that one?
            </h1>
            {/* Phones held sideways: no room left for readable rows. */}
            <div className="mt-[4dvh] h-72 min-h-0 max-w-md shrink [@media(max-height:31rem)]:hidden">
              {!sample.isPending && <Ranking songs={songs} />}
            </div>
            <div className="mt-[4dvh] flex shrink-0 flex-col gap-2.5 sm:flex-row">
              <Button size="lg" className="lg:hidden" onClick={() => openDialog("sign-up")}>
                Create an account
              </Button>
              <Button variant="secondary" size="lg" className="lg:hidden" onClick={() => openDialog("sign-in")}>
                Sign in
              </Button>
              <DemoButton />
            </div>
          </div>

          <section
            aria-labelledby="account-title"
            className="self-center rounded-3xl bg-card p-8 ring-1 ring-foreground/10 max-lg:hidden short:p-6"
          >
            <h2 id="account-title" className="mb-6 text-2xl short:mb-4">
              {ACCOUNT_TITLES[mode]}
            </h2>
            <AccountForm mode={mode} onModeChange={setMode} />
          </section>
        </main>
      </div>

      <Dialog open={dialog} onOpenChange={setDialog} title={ACCOUNT_TITLES[mode]}>
        <AccountForm mode={mode} onModeChange={setMode} />
      </Dialog>
    </div>
  );
}

function DemoButton() {
  const { data: demo } = useQuery({ queryKey: ["demo"], queryFn: api.demoStatus, staleTime: Infinity });
  const start = useMutation({
    mutationFn: api.startDemo,
    onSuccess: (token) => session.set(token.access_token),
    onError: (error) => toast.error(error.message),
  });
  if (!demo?.enabled) return null;
  return (
    <Button variant="outline" size="lg" onClick={() => start.mutate()} busy={start.isPending}>
      {start.isPending ? "Preparing a playlist…" : "Try it without an account"}
    </Button>
  );
}

/** The product, shown rather than explained: at each step, a song beats the one above it. */
function Ranking({ songs }: { songs: Song[] }) {
  const { ratings, duel } = useSampleRanking(songs.length);
  const order = ranked(ratings);
  return (
    <div className="relative h-full animate-in duration-500 fade-in-0" aria-hidden>
      {songs.map((song, i) => {
        const place = order.indexOf(i);
        return (
          <div
            key={i}
            className={cn("absolute inset-x-0 top-0 py-1 transition-transform duration-700 ease-out-soft", duel?.winner === i && "z-10")}
            style={{ height: `${100 / songs.length}%`, transform: `translateY(${place * 100}%)` }}
          >
            <div
              className={cn(
                "flex h-full items-center gap-4 rounded-2xl px-3 py-1.5 transition-colors duration-500",
                duel?.winner === i ? "bg-elevated" : "bg-card",
              )}
            >
              <span className="w-4 text-right text-sm text-muted-foreground tabular-nums">{place + 1}</span>
              <Artwork song={song} />
              <span className="min-w-0 flex-1 truncate font-medium">{song.title}</span>
              <span className="text-sm font-semibold tabular-nums">{Math.round(ratings[i]!)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const FLAT_COLORS = ["#ffd23f", "#ff6b4a", "#3ddc97", "#4aa8ff", "#ff8fc7"];

/** The cover, or the first letter on a flat colour. */
function Artwork({ song }: { song: Song }) {
  if (song.cover_url) return <Cover src={song.cover_url} className="h-full max-h-10 rounded-lg" />;
  return (
    <span
      className="grid aspect-square h-full max-h-10 shrink-0 place-items-center rounded-lg font-display font-extrabold text-page"
      style={{ backgroundColor: FLAT_COLORS[song.title.length % FLAT_COLORS.length] }}
    >
      {song.title[0]}
    </span>
  );
}
