import { useMemo, useState, type ReactNode } from "react";
import { Curves, PlotFrame } from "@/components/plot";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/cn";
import { ANSWERS, chanceOf, hold, information, quality, rarity, SIMULATED, simulate } from "@/lib/rating-maths";
import { RULES } from "@/lib/rules";

function Figure({ title, children, note }: { title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <figure className="my-2 rounded-3xl bg-card p-5 sm:p-6">
      <p className="mb-4 font-display text-lg font-extrabold tracking-tight">{title}</p>
      {children}
      {note && <figcaption className="mt-4 text-sm text-muted-foreground">{note}</figcaption>}
    </figure>
  );
}

const rounded = (share: number) => `${Math.round(share * 100)}%`;
const apart = (gap: number) => `${Math.round(gap)} points`;
const PURPLE = { line: "stroke-line-1", fill: "bg-line-1" };
const ORANGE = { line: "stroke-line-2", fill: "bg-line-2" };
const GREEN = { line: "stroke-line-3", fill: "bg-line-3" };

const BANDS = [
  ["Much better", "bg-line-1", "fill-line-1"],
  ["Better", "bg-line-1/50", "fill-line-1/50"],
  ["Can't choose", "bg-foreground/25", "fill-foreground/25"],
  ["Worse", "bg-line-2/50", "fill-line-2/50"],
  ["Much worse", "bg-line-2", "fill-line-2"],
] as const;

export function AnswersFigure() {
  const [strong, setStrong] = useState<number>(RULES.STRONG_GAP);
  return (
    <Figure title="What someone answers, by the real gap">
      <Curves
        stacked
        label="The chance of each answer for a gap from -800 to 800 points: the wider the gap, the more often the answer is much better."
        x={{ title: "Real gap between the two songs, in points", from: -800, to: 800, ticks: [-800, -400, 0, 400, 800] }}
        y={{ title: "Chance of each answer", from: 0, to: 1, ticks: [0, 0.5, 1], format: rounded }}
        curves={BANDS.map(([name, fill, line], i) => ({ name, fill, line, value: (gap) => chanceOf(ANSWERS[i]!, gap, strong, 35) }))}
        at={200}
        format={rounded}
        place={apart}
      />
      <div className="mt-4 flex items-center gap-4 text-sm tabular-nums">
        <span className="w-44 shrink-0 text-muted-foreground">“Much better” from {strong}</span>
        <Slider label="Gap from which this person says much better" value={strong} onChange={setStrong} min={100} max={900} className="flex-1" />
      </div>
    </Figure>
  );
}

export function InformationFigure() {
  return (
    <Figure title="What one duel teaches" note="An even duel with only a winner counts as 1.">
      <Curves
        label="The information of a duel falls as the gap grows. With much better as an answer, it stays near 1 up to 400 points."
        x={{ title: "Real gap between the two songs, in points", from: 0, to: 1000, ticks: [0, 200, 400, 600, 800, 1000] }}
        y={{ title: "Information on the gap", from: 0, to: 1.25, ticks: [0, 0.5, 1] }}
        curves={[
          { name: "With “much better”", ...PURPLE, value: (gap) => information(gap, RULES.STRONG_GAP) },
          { name: "Only a winner", ...ORANGE, value: (gap) => information(gap) },
        ]}
        at={400}
        format={(value) => value.toFixed(2)}
        place={apart}
      />
    </Figure>
  );
}

export function HoldFigure() {
  const spread = RULES.SPREAD;
  const unit = 1 / spread;
  return (
    <Figure title="How hard a rating is pulled back" note={`For a spread of ${spread} points. The pull of the normal law at ${spread} points counts as 1.`}>
      <Curves
        label="With a normal law the pull grows without end. With a Student law it peaks near 600 points, then weakens."
        x={{ title: "Distance from the start, in points", from: 0, to: 1500, ticks: [0, 300, 600, 900, 1200, 1500] }}
        y={{ title: "Pull towards 800", from: 0, to: 5, ticks: [0, 1, 2, 3, 4, 5] }}
        curves={[
          { name: "Student, used here", ...PURPLE, value: (away) => (hold(away, spread) * away) / unit },
          { name: "Normal", ...ORANGE, value: (away) => away / spread },
        ]}
        at={900}
        format={(value) => value.toFixed(1)}
        place={apart}
      />
    </Figure>
  );
}

export function RarityFigure() {
  return (
    <Figure title="How rare a lead is">
      <Curves
        label="The chance that an ordinary list has a first song this far ahead. The same lead is rarer in a short list, except at the far end."
        x={{ title: "Lead of the first over the mean of the others, in standard deviations", from: 1, to: 6, ticks: [1, 2, 3, 4, 5, 6] }}
        y={{ title: "Ordinary lists with such a lead", from: 0, to: 1, ticks: [0, 0.25, 0.5, 0.75, 1], format: rounded }}
        curves={[
          { name: "12 songs", ...PURPLE, value: (lead) => rarity(lead, 12) },
          { name: "30 songs", ...ORANGE, value: (lead) => rarity(lead, 30) },
          { name: "100 songs", ...GREEN, value: (lead) => rarity(lead, 100) },
        ]}
        at={2.5}
        format={(share) => (share < 0.1 ? `${(share * 100).toFixed(1)}%` : rounded(share))}
        place={(lead) => `${lead.toFixed(1)} deviations`}
      />
    </Figure>
  );
}

/** Information of a duel, as docs/ranking/time-and-people.md takes it: a fifth, when an even one is a quarter. */
const USUAL_INFORMATION = 0.2 * (Math.log(10) / 400) ** 2;

export function VoicesFigure() {
  const [apartness, setApartness] = useState<number>(RULES.PERSONAL_SPREAD);
  const limit = 1 / (USUAL_INFORMATION * apartness ** 2);
  return (
    <Figure title="What one person's duels count for">
      <Curves
        label="The duels of one person on a song count less and less for the group, and never reach a limit of a few duels."
        x={{ title: "Duels played by one person on a song", from: 0, to: 60, ticks: [0, 20, 40, 60] }}
        y={{ title: "Duels they count for", from: 0, to: 20, ticks: [0, 5, 10, 15, 20] }}
        curves={[{ name: "Count for", ...PURPLE, value: (n) => n / (1 + n / limit) }]}
        at={20}
        format={(value) => value.toFixed(1)}
        place={(n) => `${Math.round(n)} duels`}
      />
      <div className="mt-4 flex items-center gap-4 text-sm tabular-nums">
        <span className="w-44 shrink-0 text-muted-foreground">Tastes {apartness} points apart</span>
        <Slider label="How far apart the tastes of the group are" value={apartness} onChange={setApartness} min={90} max={400} className="flex-1" />
      </div>
    </Figure>
  );
}

const READINGS = [
  ["choosy", "Choosy"],
  ["elo", "Elo of chess"],
] as const;

/** Someone whose real tastes are known, and what the app understands of them, duel after duel. */
export function ListenerFigure() {
  const [seed, setSeed] = useState(7);
  const [rounds, setRounds] = useState(10);
  const [reading, setReading] = useState<(typeof READINGS)[number][0]>("choosy");
  const { tastes, moments } = useMemo(() => simulate(seed), [seed]);
  const { fit, elo } = moments[rounds]!;
  const found = reading === "choosy" ? fit.ratings : elo;
  const { order, error } = quality(found, tastes);

  // The same scale for every moment and both readings, so that they can be compared: it holds all the margins.
  const most = useMemo(() => {
    const reached = moments.slice(1).flatMap((m) => m.fit.ratings.map((rating, i) => Math.abs(rating) + 2 * m.fit.doubts[i]!));
    return Math.ceil(Math.max(...reached, ...tastes.map(Math.abs)) / 200) * 200;
  }, [moments, tastes]);
  const start = RULES.START_RATING;
  const half = Math.ceil(most / 400) * 200;
  const ticks = [-half, 0, half].map((tick) => start + tick);
  const axis = { from: start - most, to: start + most, ticks };
  const at = (value: number) => ((value + most) / (2 * most)) * 100;

  return (
    <Figure
      title="A simulated listener, whose real tastes are known"
      note={`Each dot is one of ${SIMULATED.tracks} songs. On the diagonal, its rating is exact; the bars are the margins. Both readings see the same duels. The Elo has K = ${SIMULATED.step} and takes “much better” as a win.`}
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Reading of the duels" className="flex rounded-full bg-foreground/5 p-1">
          {READINGS.map(([id, name]) => (
            <button
              key={id}
              type="button"
              aria-pressed={reading === id}
              onClick={() => setReading(id)}
              className="rounded-full px-4 py-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-foreground/15 aria-pressed:text-foreground"
            >
              {name}
            </button>
          ))}
        </div>
        <Button variant="secondary" size="sm" onClick={() => setSeed(seed + 1)}>
          Another listener
        </Button>
      </div>
      <PlotFrame
        x={{ title: "Real rating, hidden from the app", ...axis }}
        y={{ title: "Rating found", ...axis }}
        label={`After ${rounds} duels per song, ${rounded(order)} of the pairs are in the right order, with a typical error of ${Math.round(error)} points.`}
      >
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
          <path d="M0 1L1 0" strokeWidth={1} vectorEffect="non-scaling-stroke" className="stroke-foreground/30" />
        </svg>
        {found.map((rating, i) => (
          <div key={i} className="absolute inset-y-0" style={{ left: `${at(tastes[i]!)}%` }}>
            {reading === "choosy" && rounds > 0 && (
              <span
                className="absolute w-0.5 -translate-x-1/2 rounded-full bg-primary-text/35 transition-all duration-300"
                style={{ bottom: `${at(rating - 2 * fit.doubts[i]!)}%`, top: `${100 - at(rating + 2 * fit.doubts[i]!)}%` }}
              />
            )}
            <span
              className={cn("absolute size-3 -translate-x-1/2 translate-y-1/2 rounded-full ring-2 ring-card transition-all duration-300", reading === "choosy" ? "bg-line-1" : "bg-line-2")}
              style={{ bottom: `${at(rating)}%` }}
            />
          </div>
        ))}
      </PlotFrame>
      <div className="mt-5 flex items-center gap-4 text-sm tabular-nums">
        <span className="w-32 shrink-0 text-muted-foreground">{rounds} duels per song</span>
        <Slider label="Duels per song" value={rounds} onChange={setRounds} max={SIMULATED.rounds} className="flex-1" />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-4 tabular-nums">
        <div>
          <dt className="text-sm text-muted-foreground">Pairs in the right order</dt>
          <dd className="font-display text-3xl font-extrabold">{rounded(order)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Typical error, in points</dt>
          <dd className="font-display text-3xl font-extrabold">{Math.round(error)}</dd>
        </div>
      </dl>
    </Figure>
  );
}
