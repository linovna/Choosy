import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { api, session } from "@/lib/api";
import { cn } from "@/lib/cn";

export function LandingPage() {
  const { data: demo } = useQuery({ queryKey: ["demo"], queryFn: api.demoStatus, staleTime: Infinity });
  const startDemo = useMutation({ mutationFn: api.startDemo, onSuccess: (t) => session.set(t.access_token) });

  return (
    <div className="relative isolate min-h-dvh overflow-hidden">
      <title>Music Rankings</title>
      <div
        className="absolute inset-0 -z-10 bg-[radial-gradient(60rem_40rem_at_15%_10%,--alpha(var(--color-primary)/35%),transparent_70%)]"
        aria-hidden
      />
      <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 sm:px-8">
        <header className="py-6">
          <Logo />
        </header>
        <main className="grid flex-1 items-center gap-12 pb-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,24rem)] lg:gap-20">
          <div>
            <h1 className="text-5xl leading-[1.02] sm:text-6xl xl:text-7xl">This song, or that one?</h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">
              Import a Deezer playlist and pick your favourite, two songs at a time. Every answer moves their rating, and your
              real ranking appears.
            </p>
            {demo?.enabled && (
              <div className="mt-8">
                <Button variant="light" size="lg" onClick={() => startDemo.mutate()} busy={startDemo.isPending}>
                  {startDemo.isPending ? "Preparing a playlist…" : "Try it without an account"}
                </Button>
                {startDemo.error && (
                  <div className="mt-4 max-w-md">
                    <ErrorText>{startDemo.error.message}</ErrorText>
                  </div>
                )}
              </div>
            )}
            <LiveRanking />
          </div>
          <AccountForm />
        </main>
      </div>
    </div>
  );
}

function AccountForm() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const signUp = mode === "up";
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
  const switchMode = () => {
    setMode(signUp ? "in" : "up");
    submit.reset();
  };

  return (
    <section className="rounded-3xl bg-card p-6 ring-1 ring-foreground/10 sm:p-8">
      <h2 className="text-2xl">{signUp ? "Create your account" : "Sign in"}</h2>
      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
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
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {signUp ? "Already have an account?" : "New here?"}{" "}
        <button type="button" onClick={switchMode} className="rounded font-semibold text-primary-text hover:underline">
          {signUp ? "Sign in" : "Create an account"}
        </button>
      </p>
    </section>
  );
}

const SAMPLE = [
  { name: "Slow burner", colors: "from-amber-400 to-rose-600" },
  { name: "Summer anthem", colors: "from-cyan-300 to-blue-700" },
  { name: "Guilty pleasure", colors: "from-fuchsia-400 to-violet-700" },
  { name: "Old favourite", colors: "from-lime-300 to-emerald-700" },
];
/** Who wins each duel, by index in SAMPLE: the last becomes first, step by step. */
const DUELS = [
  [3, 2],
  [1, 0],
  [3, 0],
  [2, 0],
  [3, 1],
] as const;

/** A ranking sorting itself: the product, shown rather than explained. */
function LiveRanking() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setStep((s) => (s + 1) % (DUELS.length + 3)), 1600);
    return () => clearInterval(timer);
  }, []);

  const ratings = [832, 824, 808, 800];
  for (const [winner, loser] of DUELS.slice(0, step)) {
    ratings[winner]! += 32;
    ratings[loser]! -= 32;
  }
  const order = SAMPLE.map((_, i) => i).sort((a, b) => ratings[b]! - ratings[a]!);
  const duel: readonly number[] = DUELS[step] ?? [];

  return (
    <div className="relative mt-12 h-64 max-w-md max-lg:hidden" aria-hidden>
      {SAMPLE.map(({ name, colors }, i) => (
        <div
          key={name}
          className={cn(
            "absolute inset-x-0 flex h-14 items-center gap-4 rounded-2xl px-3 transition-all duration-700 ease-out-soft",
            duel.includes(i) ? "bg-foreground/12" : "bg-foreground/4",
          )}
          style={{ transform: `translateY(${order.indexOf(i) * 4}rem)` }}
        >
          <span className="w-4 text-right text-sm text-muted-foreground tabular-nums">{order.indexOf(i) + 1}</span>
          <span className={cn("size-9 rounded-lg bg-linear-to-br", colors)} />
          <span className="flex-1 font-medium">{name}</span>
          <span className="text-sm font-semibold tabular-nums">{ratings[i]}</span>
        </div>
      ))}
    </div>
  );
}
