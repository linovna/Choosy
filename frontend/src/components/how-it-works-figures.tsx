import { useMemo, useState } from "react";
import { apart, Choice, Figure, GREEN, hundredths, asTick, ORANGE, PURPLE, Result, Results, rounded, Setting } from "@/components/how-it-works-figure";
import { Curves, PlotFrame } from "@/components/plot";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { ANSWERS, chanceOf, hold, information, quality, rarity, SIMULATED, simulate } from "@/lib/rating-maths";
import { decimal, plural, tn } from "@choosy/shared/format";
import { phrase, t } from "@choosy/shared/i18n";
import { RULES } from "@choosy/shared/rules";

const BANDS = [
  [phrase("Much better"), "bg-line-1", "fill-line-1"],
  [phrase("Better"), "bg-line-1/50", "fill-line-1/50"],
  [phrase("Can't choose"), "bg-foreground/25", "fill-foreground/25"],
  [phrase("Worse"), "bg-line-2/50", "fill-line-2/50"],
  [phrase("Much worse"), "bg-line-2", "fill-line-2"],
] as const;

export function AnswersFigure() {
  const [strong, setStrong] = useState<number>(RULES.STRONG_GAP);
  return (
    <Figure title={t("What someone answers, by the real gap")}>
      <Curves
        stacked
        label={t("The chance of each answer for a gap from -800 to 800 points: the wider the gap, the more often the answer is much better.")}
        x={{ title: t("Real gap between the two songs, in points"), from: -800, to: 800, ticks: [-800, -400, 0, 400, 800] }}
        y={{ title: t("Chance of each answer"), from: 0, to: 1, ticks: [0, 0.5, 1], format: rounded }}
        curves={BANDS.map(([name, fill, line], i) => ({ name: t(name), fill, line, value: (gap) => chanceOf(ANSWERS[i]!, gap, strong, 35) }))}
        at={200}
        format={rounded}
        place={apart}
      />
      <Setting text={t("“Much better” from {gap}", { gap: strong })} label={t("Gap from which this person says much better")} value={strong} onChange={setStrong} min={100} max={900} />
    </Figure>
  );
}

export function InformationFigure() {
  return (
    <Figure title={t("What one duel teaches")} note={t("An even duel with only a winner counts as 1.")}>
      <Curves
        label={t("The information of a duel falls as the gap grows. With much better as an answer, it stays near 1 up to 400 points.")}
        x={{ title: t("Real gap between the two songs, in points"), from: 0, to: 1000, ticks: [0, 200, 400, 600, 800, 1000] }}
        y={{ title: t("Information on the gap"), from: 0, to: 1.25, ticks: [0, 0.5, 1], format: asTick }}
        curves={[
          { name: t("With “much better”"), ...PURPLE, value: (gap) => information(gap, RULES.STRONG_GAP) },
          { name: t("Only a winner"), ...ORANGE, value: (gap) => information(gap) },
        ]}
        at={400}
        format={(value) => decimal(value, 2)}
        place={apart}
      />
    </Figure>
  );
}

export function HoldFigure() {
  const spread = RULES.SPREAD;
  const unit = 1 / spread;
  return (
    <Figure title={t("How hard a rating is pulled back")} note={t("For a spread of {spread} points. The pull of the normal law at {spread} points counts as 1.", { spread })}>
      <Curves
        label={t("With a normal law the pull grows without end. With a Student law it peaks near 600 points, then weakens.")}
        x={{ title: t("Distance from the start, in points"), from: 0, to: 1500, ticks: [0, 300, 600, 900, 1200, 1500] }}
        y={{ title: t("Pull towards 800"), from: 0, to: 5, ticks: [0, 1, 2, 3, 4, 5] }}
        curves={[
          { name: t("Student, used here"), ...PURPLE, value: (away) => (hold(away, spread) * away) / unit },
          { name: t("Normal"), ...ORANGE, value: (away) => away / spread },
        ]}
        at={900}
        format={(value) => decimal(value)}
        place={apart}
      />
    </Figure>
  );
}

export function RarityFigure() {
  return (
    <Figure title={t("How rare a lead is")}>
      <Curves
        label={t("The chance that an ordinary list has a first song this far ahead. The same lead is rarer in a short list, except at the far end.")}
        x={{ title: t("Lead of the first over the mean of the others, in standard deviations"), from: 1, to: 6, ticks: [1, 2, 3, 4, 5, 6] }}
        y={{ title: t("Ordinary lists with such a lead"), from: 0, to: 1, ticks: [0, 0.25, 0.5, 0.75, 1], format: rounded }}
        curves={[
          { name: plural(12, "song"), ...PURPLE, value: (lead) => rarity(lead, 12) },
          { name: plural(30, "song"), ...ORANGE, value: (lead) => rarity(lead, 30) },
          { name: plural(100, "song"), ...GREEN, value: (lead) => rarity(lead, 100) },
        ]}
        at={2.5}
        format={(share) => (share < 0.1 ? hundredths(decimal(share * 100)) : rounded(share))}
        place={(lead) => t("{lead} deviations", { lead: decimal(lead) })}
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
    <Figure title={t("What one person's duels count for")}>
      <Curves
        label={t("The duels of one person on a song count less and less for the group, and never reach a limit of a few duels.")}
        x={{ title: t("Duels played by one person on a song"), from: 0, to: 60, ticks: [0, 20, 40, 60] }}
        y={{ title: t("Duels they count for"), from: 0, to: 20, ticks: [0, 5, 10, 15, 20] }}
        curves={[{ name: t("Count for"), ...PURPLE, value: (n) => n / (1 + n / limit) }]}
        at={20}
        format={(value) => decimal(value)}
        place={(n) => plural(Math.round(n), "duel")}
      />
      <Setting text={t("Tastes {gap} points apart", { gap: apartness })} label={t("How far apart the tastes of the group are")} value={apartness} onChange={setApartness} min={90} max={400} />
    </Figure>
  );
}

const READINGS = [
  ["choosy", null],
  ["elo", phrase("Elo of chess")],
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
      title={t("A simulated listener, whose real tastes are known")}
      note={t("Each dot is one of {songs} songs. On the diagonal, its rating is exact; the bars are the margins. Both readings see the same duels. The Elo has K = {step} and takes “much better” as a win.", { songs: SIMULATED.tracks, step: SIMULATED.step })}
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Choice label={t("Reading of the duels")} options={READINGS.map(([id, name]) => [id, name ? t(name) : "Choosy"] as const)} value={reading} onChange={setReading} />
        <Button variant="secondary" size="sm" onClick={() => setSeed(seed + 1)}>
          {t("Another listener")}
        </Button>
      </div>
      <PlotFrame
        x={{ title: t("Real rating, hidden from the app"), ...axis }}
        y={{ title: t("Rating found"), ...axis }}
        label={t("After {rounds} duels per song, {share} of the pairs are in the right order, with a typical error of {error} points.", { rounds, share: rounded(order), error: Math.round(error) })}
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
      <Setting text={tn(rounds, "{n} duel per song", "{n} duels per song", {}, String)} label={t("Duels per song")} value={rounds} onChange={setRounds} max={SIMULATED.rounds} />
      <Results>
        <Result name={t("Pairs in the right order")}>{rounded(order)}</Result>
        <Result name={t("Typical error, in points")}>{Math.round(error)}</Result>
      </Results>
    </Figure>
  );
}
