import { Suspense, use, useMemo, useState } from "react";
import { Choice, Figure, GREEN, ORANGE, Pending, PURPLE, Result, Results, rounded, Setting } from "@/components/how-it-works-figure";
import { Curves, PlotFrame } from "@/components/plot";
import { Button } from "@/components/ui/button";
import { inBackground } from "@/lib/background";
import { cn } from "@/lib/cn";
import { BETA, mean, randomFrom, sigmoid, SIMULATED, simulate, tiePlaces } from "@/lib/rating-maths";
import { decimal, plural, tn } from "@choosy/shared/format";
import { phrase, t } from "@choosy/shared/i18n";
import { RULES } from "@choosy/shared/rules";
import { normalFrom } from "@/lib/taste-maths";

/** The figures of the maths that show an idea at work, one per section. The other ones are in `how-it-works-figures`. */

const duelsPerSong = (n: number) => tn(Math.round(n), "{n} duel per song", "{n} duels per song", {}, String);
const signed = (value: number) => (value > 0 ? `+${Math.round(value)}` : String(Math.round(value)).replace("-", "−"));
const range = (from: number, to: number, steps: number) => Array.from({ length: steps + 1 }, (_, i) => from + (i / steps) * (to - from));

/** A measure known at a few places only, joined by straight lines. */
const joined = (points: readonly (readonly [number, number])[]) => (x: number) => {
  const next = Math.max(1, points.findIndex(([at]) => at >= x));
  const [x0, y0] = points[next - 1]!;
  const [x1, y1] = points[next]!;
  return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
};

type Reading = ReturnType<typeof joined>;

export function GapFeltFigure() {
  const [gap, setGap] = useState(200);
  const from = -1200;
  const to = 1800;
  const density = (u: number) => 4 * sigmoid(BETA * (u - gap)) * (1 - sigmoid(BETA * (u - gap)));
  const at = (u: number) => (u - from) / (to - from);
  const area = (low: number, high: number) =>
    `M${at(low)} 1${range(low, high, 120)
      .map((u) => `L${at(u)} ${1 - density(u) / 1.1}`)
      .join("")}L${at(high)} 1Z`;
  const chance = sigmoid(BETA * gap);
  return (
    <Figure title={t("The gap you feel, from one duel to the next")} note={t("Move the real gap: the whole hill moves with it, and more of it passes on the side of A.")}>
      <PlotFrame
        x={{ title: t("Gap felt between A and B, in points"), from, to, ticks: [-800, 0, 800, 1600], format: signed }}
        y={{ title: t("How often it is felt"), from: 0, to: 1.1, ticks: [0], format: () => "" }}
        label={t("For a real gap of {gap} points, the gap felt is above zero {share} of the time.", { gap, share: rounded(chance) })}
      >
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
          <path d={area(from, 0)} className="fill-line-2" />
          <path d={area(0, to)} className="fill-line-1" />
        </svg>
        <div className="absolute inset-y-0 border-l border-dashed border-foreground/60" style={{ left: `${at(gap) * 100}%` }}>
          <span className="absolute top-0 left-2 whitespace-nowrap text-foreground">{t("Real gap")}</span>
        </div>
      </PlotFrame>
      <Setting text={t("A is {gap} points ahead", { gap })} label={t("Real gap")} value={gap} onChange={setGap} max={600} />
      <Results>
        <Result name={t("You choose A")}>{rounded(chance)}</Result>
        <Result name={t("You choose B")}>{rounded(1 - chance)}</Result>
      </Results>
    </Figure>
  );
}

const LISTENERS = 12;

const LEARNING_TITLE = phrase("One step, or all the way");
let learnt: ReturnType<typeof ask> | undefined;
const ask = () => inBackground("learning", LISTENERS);

export const LearningFigure = () => (
  <Suspense fallback={<Pending title={t(LEARNING_TITLE)} className="h-100 sm:h-112" />}>
    <Learning />
  </Suspense>
);

function Learning() {
  const errors = use((learnt ??= ask()));
  const [choosy, elo] = [errors.choosy, errors.elo].map((all) => joined(all.map((error, round) => [round, error] as const))) as [Reading, Reading];
  const most = Math.ceil(Math.max(...range(0, SIMULATED.rounds, SIMULATED.rounds).flatMap((round) => [choosy(round), elo(round)])) / 100) * 100;
  return (
    <Figure
      title={t(LEARNING_TITLE)}
      note={t("Mean of {listeners} simulated listeners, who each rank {songs} songs. Both readings see the same duels. The Elo has K = {step}.", { listeners: LISTENERS, songs: SIMULATED.tracks, step: SIMULATED.step })}
    >
      <Curves
        label={t("The error of the fit falls quickly from the first duels. The error of the Elo of chess falls much more slowly.")}
        x={{ title: t("Duels per song"), from: 0, to: SIMULATED.rounds, ticks: [0, 10, 20, 30, 40] }}
        y={{ title: t("Typical error, in points"), from: 0, to: most, ticks: range(0, most, most / 100) }}
        curves={[
          { name: t("Fit on all the duels"), ...PURPLE, value: choosy },
          { name: t("Elo of chess"), ...ORANGE, value: elo },
        ]}
        at={10}
        format={(value) => String(Math.round(value))}
        place={duelsPerSong}
      />
    </Figure>
  );
}

/** One song and its duels: the opponent, from the start, and whether it won. */
const MET = [
  [-80, true],
  [60, true],
  [150, true],
  [240, true],
  [330, false],
  [300, true],
  [420, false],
  [380, true],
] as const;
const { TAIL_DEGREES, SPREAD } = RULES;
const likelihood = (rating: number) =>
  MET.reduce<number>((sum, [other, won]) => sum + Math.log(sigmoid(BETA * (won ? rating - other : other - rating))), 0) -
  ((TAIL_DEGREES + 1) / 2) * Math.log(1 + rating ** 2 / (TAIL_DEGREES * SPREAD ** 2));

/** The steps of Newton from the start, as the server makes them when the other songs stay where they are. */
const CLIMB = range(1, 5, 4).reduce<number[]>(
  (places) => {
    const at = places.at(-1)!;
    const held = (TAIL_DEGREES + 1) / (TAIL_DEGREES + at ** 2 / SPREAD ** 2) / SPREAD ** 2;
    const chances = MET.map(([other, won]) => [sigmoid(BETA * (at - other)), won ? 1 : 0] as const);
    const slope = chances.reduce<number>((sum, [p, won]) => sum + BETA * (won - p), 0) - held * at;
    const curvature = chances.reduce<number>((sum, [p]) => sum + BETA ** 2 * p * (1 - p), 0) + held;
    return [...places, at + Math.min(Math.max(slope / curvature, -1 / BETA), 1 / BETA)];
  },
  [0],
);

export function ClimbFigure() {
  const [step, setStep] = useState(1);
  const from = -400;
  const to = 900;
  const top = likelihood(CLIMB.at(-1)!);
  const low = likelihood(from);
  const up = (rating: number) => (likelihood(rating) - low) / (top - low) / 1.08;
  const across = (rating: number) => (rating - from) / (to - from);
  return (
    <Figure
      title={t("Climbing to the most likely rating")}
      note={t("A song that won six duels out of eight. The width of the top is its doubt: the sharper the hill, the surer the rating.")}
    >
      <PlotFrame
        x={{ title: t("Rating of the song, from the start at {start}", { start: RULES.START_RATING }), from, to, ticks: [-400, 0, 400, 800], format: signed }}
        y={{ title: t("How well it explains the answers"), from: 0, to: 1.08, ticks: [0], format: () => "" }}
        label={t("After {step} steps the song is {gap} points from the start, close to the top of the hill.", { step, gap: Math.round(CLIMB[step]!) })}
      >
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
          <path
            d={range(from, to, 120)
              .map((rating, i) => `${i ? "L" : "M"}${across(rating)} ${1 - up(rating)}`)
              .join("")}
            fill="none"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
            className="stroke-foreground/35"
          />
          <path
            d={CLIMB.slice(0, step + 1)
              .map((rating, i) => `${i ? "L" : "M"}${across(rating)} ${1 - up(rating)}`)
              .join("")}
            fill="none"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
            className="stroke-line-1"
          />
        </svg>
        {CLIMB.slice(0, step + 1).map((rating, i) => (
          <span
            key={i}
            className={cn("absolute -translate-x-1/2 translate-y-1/2 rounded-full bg-line-1 ring-2 ring-card", i === step ? "size-4" : "size-2.5")}
            style={{ left: `${across(rating) * 100}%`, bottom: `${up(rating) * 100}%` }}
          />
        ))}
      </PlotFrame>
      <Setting text={plural(step, "step")} label={t("Steps")} value={step} onChange={setStep} max={CLIMB.length - 1} />
      <Results>
        <Result name={t("Rating")}>{RULES.START_RATING + Math.round(CLIMB[step]!)}</Result>
        <Result name={t("Last step")}>{step ? signed(CLIMB[step]! - CLIMB[step - 1]!) : "–"}</Result>
      </Results>
    </Figure>
  );
}

/** An album with two songs far ahead, as common ratings. */
const TWO_AHEAD = [1270, 1240, 890, 850, 830, 800, 780, 760, 730, 700, 660];
const AXIS = [400, 1400] as const;

/** Why each favourite is compared with the songs below it only: with both of them in, the spread is too wide for any to stand out. */
export function FavouritesFigure() {
  const at = (rating: number) => ((rating - AXIS[0]) / (AXIS[1] - AXIS[0])) * 100;
  const rows = [
    { label: t("The first, against all the others"), tested: 0 },
    { label: t("The second, without the first"), tested: 1 },
  ].map((row) => {
    const others = TWO_AHEAD.slice(row.tested + 1);
    const mean = others.reduce((sum, r) => sum + r, 0) / others.length;
    const spread = Math.sqrt(others.reduce((sum, r) => sum + (r - mean) ** 2, 0) / (others.length - 1));
    return { ...row, from: mean - 2 * spread, to: mean + 2 * spread, gap: (TWO_AHEAD[row.tested]! - mean) / spread };
  });
  return (
    <Figure title={t("Two favourites hide each other")} note={t("The band is two deviations around the mean of the songs compared with. The hollow dot is left out.")}>
      <div
        role="img"
        aria-label={rows.map((row) => t("{row}: {gap} deviations ahead.", { row: row.label, gap: decimal(row.gap) })).join(" ")}
        className="text-xs text-muted-foreground tabular-nums"
      >
        {rows.map((row) => (
          <div key={row.label} className="mb-5">
            <p className="flex justify-between gap-4">
              <span>{row.label}</span>
              <span className="font-semibold text-foreground">{t("{gap} deviations ahead", { gap: decimal(row.gap) })}</span>
            </p>
            <div className="relative mt-2 h-8 border-b border-foreground/8">
              <span className="absolute inset-y-1.5 rounded-full bg-line-2/30" style={{ left: `${at(row.from)}%`, right: `${100 - at(row.to)}%` }} />
              {TWO_AHEAD.map((rating, i) => (
                <span
                  key={rating}
                  className={cn(
                    "absolute top-1/2 size-3 -translate-1/2 rounded-full",
                    i < row.tested ? "border-2 border-foreground/40" : i === row.tested ? "bg-line-1 ring-2 ring-card" : "bg-line-2",
                  )}
                  style={{ left: `${at(rating)}%` }}
                />
              ))}
            </div>
          </div>
        ))}
        <div className="relative h-4">
          {[500, 700, 900, 1100, 1300].map((tick) => (
            <span key={tick} className="absolute -translate-x-1/2" style={{ left: `${at(tick)}%` }}>
              {tick}
            </span>
          ))}
        </div>
        <p className="mt-1 text-center">{t("Common rating")}</p>
      </div>
    </Figure>
  );
}

export function TiesFigure() {
  const [rounds, setRounds] = useState(2);
  const { moments } = useMemo(() => simulate(1), []);
  const { fit } = moments[rounds]!;
  const songs = fit.ratings.map((rating, i) => ({ rating, doubt: fit.doubts[i]! })).toSorted((a, b) => b.rating - a.rating);
  const most = useMemo(
    () => Math.ceil(Math.max(...moments.flatMap((m) => m.fit.ratings.map((rating, i) => Math.abs(rating) + 2 * m.fit.doubts[i]!))) / 200) * 200,
    [moments],
  );
  const places = tiePlaces(songs);
  const at = (value: number) => ((value + most) / (2 * most)) * 100;
  const groups = [...new Set(places)].filter((place) => places.indexOf(place) !== places.lastIndexOf(place));
  const nbTied = places.filter((place) => groups.includes(place)).length;
  return (
    <Figure title={t("Ties melt away as you play")} note={t("Each bar is the margin of a song. Songs tied for now share a place, and a colour. The others are grey.")}>
      <div role="img" aria-label={t("After {rounds} duels per song, {tied} songs of {songs} are tied with another.", { rounds, tied: nbTied, songs: songs.length })} className="text-xs text-muted-foreground tabular-nums">
        <p className="mb-2">{t("Place")}</p>
        {songs.map((song, i) => {
          const group = groups.indexOf(places[i]!);
          const [bar, dot] = group < 0 ? ["bg-foreground/15", "bg-foreground/50"] : group % 2 ? ["bg-line-2/40", "bg-line-2"] : ["bg-line-1/40", "bg-line-1"];
          return (
            <div key={i} className="flex h-6 items-center gap-3">
              <span className="w-5 text-right font-semibold text-foreground">{places[i]! + 1}</span>
              <div className="relative h-full flex-1 border-b border-foreground/8">
                <span
                  className={cn("absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full transition-all duration-300", bar)}
                  style={{ left: `${at(song.rating - 2 * song.doubt)}%`, right: `${100 - at(song.rating + 2 * song.doubt)}%` }}
                />
                <span
                  className={cn("absolute top-1/2 size-3 -translate-1/2 rounded-full ring-2 ring-card transition-all duration-300", dot)}
                  style={{ left: `${at(song.rating)}%` }}
                />
              </div>
            </div>
          );
        })}
        <div className="relative mt-2 ml-8 h-4">
          {[-most / 2, 0, most / 2].map((tick) => (
            <span key={tick} className="absolute -translate-x-1/2" style={{ left: `${at(tick)}%` }}>
              {RULES.START_RATING + tick}
            </span>
          ))}
        </div>
        <p className="mt-1 ml-8 text-center">{t("Rating")}</p>
      </div>
      <Setting text={duelsPerSong(rounds)} label={t("Duels per song")} value={rounds} onChange={setRounds} max={SIMULATED.rounds} />
    </Figure>
  );
}

const PLAYERS = [1090, 1010, 960, 840, 800, 730, 640, 560];
const LETTERS = "ABCDEFGH";

export function NextDuelFigure() {
  const [{ duels, met }, setPlayed] = useState(() => ({ duels: [3, 2, 2, 2, 1, 2, 2, 2], met: ["3,4"] }));
  // The best fifth of eight songs is the first two.
  const turn = PLAYERS.map((_, i) => duels[i]! / (i < 2 ? RULES.FAVOURITE_BOOST : 1));
  const first = turn.indexOf(Math.min(...turn));
  const meetings = (i: number) => met.filter((pair) => pair === [first, i].toSorted((a, b) => a - b).join()).length;
  const prices = PLAYERS.map((rating, i) => (i === first ? Infinity : Math.abs(rating - PLAYERS[first]!) + RULES.MEETING_COST * meetings(i)));
  const second = prices.indexOf(Math.min(...prices));
  const widest = Math.max(600, ...prices.filter(Number.isFinite));
  const play = () =>
    setPlayed({
      duels: duels.map((n, i) => (i === first || i === second ? n + 1 : n)),
      met: [...met, [first, second].toSorted((a, b) => a - b).join()],
    });
  return (
    <Figure title={t("Who plays next?")} note={t("The shortest bar wins. Here the ratings stay still, so that one can follow: in the app they move after each answer.")}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite">
          {t("<b>{first}</b> has waited the longest. It meets <b>{second}</b>.", { first: LETTERS[first], second: LETTERS[second], b: (words) => <strong>{words}</strong> })}
        </p>
        <Button variant="secondary" size="sm" onClick={play}>
          {t("Play it")}
        </Button>
      </div>
      <div className="grid grid-cols-[auto_auto_auto_1fr] items-center gap-x-4 gap-y-1.5 text-sm tabular-nums">
        <span className="text-xs text-muted-foreground">{t("Song")}</span>
        <span className="text-right text-xs text-muted-foreground">{t("Rating")}</span>
        <span className="text-right text-xs text-muted-foreground">{t("Duels")}</span>
        <span className="flex flex-wrap gap-x-4 text-xs text-muted-foreground">
          {t("Price to meet {song}, in points:", { song: LETTERS[first]! })}
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-line-1" aria-hidden /> {t("gap")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-line-2" aria-hidden /> {t("already met")}
          </span>
        </span>
        {PLAYERS.map((rating, i) => {
          const chosen = i === first || i === second;
          return (
            <div key={rating} className={cn("col-span-4 grid grid-cols-subgrid items-center", !chosen && "text-muted-foreground")}>
              <span className={cn(chosen && "font-semibold")}>{LETTERS[i]}</span>
              <span className="text-right">{rating}</span>
              <span className="text-right">{duels[i]}</span>
              {i === first ? (
                <span>{t("plays")}</span>
              ) : (
                <span className="flex h-5 items-center gap-0.5">
                  <span className="h-2 rounded-full bg-line-1 transition-all" style={{ width: `${(Math.abs(rating - PLAYERS[first]!) / widest) * 80}%` }} />
                  {meetings(i) > 0 && (
                    <span className="h-2 rounded-full bg-line-2 transition-all" style={{ width: `${((RULES.MEETING_COST * meetings(i)) / widest) * 80}%` }} />
                  )}
                  <span className="pl-2">{prices[i]}</span>
                </span>
              )}
            </div>
          );
        })}
      </div>
    </Figure>
  );
}

export function DriftFigure() {
  const [doubt, setDoubt] = useState(60);
  return (
    <Figure title={t("Doubt comes back with time")} note={t("It stops at {spread} points, the doubt on a song that has never played. This is a real ceiling of the calculation.", { spread: SPREAD })}>
      <Curves
        label={t("The doubt on a rating grows quickly in the first months, then more slowly, up to the doubt of a new song.")}
        x={{ title: t("Months since the end of the period"), from: 0, to: 120, ticks: [0, 24, 48, 72, 96, 120] }}
        y={{ title: t("Doubt on the rating, in points"), from: 0, to: 350, ticks: [0, 100, 200, 300] }}
        curves={[{ name: t("Doubt"), ...PURPLE, value: (months) => Math.min(Math.sqrt(doubt ** 2 + RULES.DRIFT ** 2 * months), SPREAD) }]}
        at={12}
        format={(value) => String(Math.round(value))}
        place={(months) => tn(Math.round(months), "{n} month later", "{n} months later", {}, String)}
      />
      <Setting text={t("{doubt} points at first", { doubt })} label={t("Doubt at the end of the period")} value={doubt} onChange={setDoubt} min={30} max={250} />
    </Figure>
  );
}

/** Five people on one song: what their duels say by themselves, and the doubt on their rating. */
const OPINIONS = [
  [phrase("Many duels"), 380, 60],
  [phrase("A good number"), 450, 90],
  [phrase("Some"), 300, 140],
  [phrase("A few"), 520, 200],
  [phrase("Hardly any"), 700, 230],
] as const;
const HELD = (TAIL_DEGREES + 1) / TAIL_DEGREES / SPREAD ** 2;
const DIFFER = 100;
const SIDES = [
  ["rated", phrase("As rated")],
  ["said", phrase("Caution taken back")],
] as const;

export function CautionFigure() {
  const [side, setSide] = useState<(typeof SIDES)[number][0]>("rated");
  const people = OPINIONS.map(([amount, says, doubt]) => {
    const said = 1 / doubt ** 2 - HELD;
    return { name: t(amount), says, rated: says * said * doubt ** 2, doubt, blur: 1 / Math.sqrt(said), weight: 1 / (1 / said + DIFFER ** 2) };
  });
  const all = people.reduce((sum, person) => sum + person.weight, 0);
  const rows = people.map((person) =>
    side === "said"
      ? { name: person.name, at: person.says, blur: person.blur, share: person.weight / all }
      : { name: person.name, at: person.rated, blur: person.doubt, share: 1 / people.length },
  );
  const together =
    side === "said" ? people.reduce((sum, person) => sum + person.weight * person.says, 0) / (all + HELD) : mean(people.map((person) => person.rated));
  const across = (value: number) => ((value + 200) / 1500) * 100;
  return (
    <Figure
      title={t("Five people, one song")}
      note={t("The bars are one doubt on each side. The larger the dot, the more the opinion weighs: the plain mean on one side, the weights of the formula below on the other.")}
    >
      <div className="mb-5 flex">
        <Choice label={t("What is combined")} options={SIDES.map(([id, name]) => [id, t(name)] as const)} value={side} onChange={setSide} />
      </div>
      <div role="img" aria-label={t("Together, these five opinions put the song {gap} points above the start.", { gap: Math.round(together) })} className="text-sm tabular-nums">
        {rows.map(({ name, at, blur, share }) => (
          <div key={name} className="flex h-9 items-center gap-3">
            <span className="w-28 shrink-0 text-muted-foreground">{name}</span>
            <div className="relative h-full flex-1 border-b border-foreground/8">
              <span
                className="absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-primary-text/50 transition-all duration-300"
                style={{ left: `${across(at - blur)}%`, right: `${100 - across(at + blur)}%` }}
              />
              <span
                className="absolute top-1/2 -translate-1/2 rounded-full bg-line-1 ring-2 ring-card transition-all duration-300"
                style={{ left: `${across(at)}%`, width: 44 * Math.sqrt(share), height: 44 * Math.sqrt(share) }}
              />
            </div>
          </div>
        ))}
        <div className="flex h-11 items-center gap-3">
          <span className="w-28 shrink-0 font-semibold">{t("Together")}</span>
          <div className="relative h-full flex-1">
            <span className="absolute top-1/2 size-4 -translate-1/2 rotate-45 rounded-xs bg-line-2 transition-all duration-300" style={{ left: `${across(together)}%` }} />
            <span className="absolute top-1/2 -translate-y-1/2 pl-4 font-semibold transition-all duration-300" style={{ left: `${across(together)}%` }}>
              {signed(together)}
            </span>
          </div>
        </div>
        <div className="relative ml-31 h-4 text-xs text-muted-foreground">
          {[0, 400, 800, 1200].map((tick) => (
            <span key={tick} className="absolute -translate-x-1/2" style={{ left: `${across(tick)}%` }}>
              {signed(tick)}
            </span>
          ))}
        </div>
        <p className="mt-1 ml-31 text-center text-xs text-muted-foreground">{t("Rating of the song, in points from the start")}</p>
      </div>
    </Figure>
  );
}

export function CompatibilityFigure() {
  const [link, setLink] = useState(60);
  const songs = useMemo(() => {
    const random = randomFrom(11);
    const draw = () => Math.min(Math.max(normalFrom(random), -2), 2);
    return Array.from({ length: 40 }, () => [draw(), draw()] as const);
  }, []);
  const rho = link / 100;
  const across = (value: number) => ((value + 3) / 6) * 100;
  const axis = { from: -3, to: 3, ticks: [-2, 0, 2], format: signed };
  return (
    <Figure
      title={t("Two people, the same songs")}
      note={t("Each dot is a song. In purple, both lean the same way; in orange, one loves what the other leaves. The opinions are made up.")}
    >
      <PlotFrame
        x={{ title: t("Your opinion, in standard deviations"), ...axis }}
        y={{ title: t("Their opinion"), ...axis }}
        label={t("With a correlation of {rho}, two songs are put in the same order {share} of the time.", { rho, share: rounded(0.5 + Math.asin(rho) / Math.PI) })}
      >
        <div className="absolute inset-y-0 left-1/2 border-l border-foreground/25" />
        {songs.map(([x, own], i) => {
          const y = rho * x + Math.sqrt(1 - rho ** 2) * own;
          return (
            <span
              key={i}
              className={cn("absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full ring-2 ring-card", x * y > 0 ? "bg-line-1" : "bg-line-2")}
              style={{ left: `${across(x)}%`, bottom: `${across(y)}%` }}
            />
          );
        })}
      </PlotFrame>
      <Setting text={t("Correlation {rho}", { rho: decimal(rho, 2).replace("-", "−") })} label={t("Correlation, in hundredths")} value={link} onChange={setLink} min={-100} max={100} />
      <Results>
        <Result name={t("Compatibility")}>{rounded(0.5 + Math.asin(rho) / Math.PI)}</Result>
      </Results>
    </Figure>
  );
}

export function SeatsFigure() {
  return (
    <Figure
      title={t("The first song of an ordinary list")}
      note={t("A first song in an ordinary list of n is about as far ahead as one song in n. The lowest chances enter the final.")}
    >
      <Curves
        label={t("With the chance alone, long lists get much lower figures. With the whole size, every list gets the same. The square root is in between.")}
        x={{ title: t("Songs in the list"), from: 8, to: 200, ticks: [8, 50, 100, 150, 200] }}
        y={{ title: t("Chance read"), from: 0, to: 0.7, ticks: [0, 0.2, 0.4, 0.6], format: rounded }}
        curves={[
          { name: t("Whole size, n"), ...GREEN, value: (n) => 1 - (1 - 1 / n) ** n },
          { name: t("Square root, used here"), ...PURPLE, value: (n) => 1 - (1 - 1 / n) ** Math.sqrt(n) },
          { name: t("Chance alone, 1"), ...ORANGE, value: (n) => 1 / n },
        ]}
        at={100}
        format={rounded}
        place={(n) => plural(Math.round(n), "song")}
      />
    </Figure>
  );
}

export function ResultsFigure() {
  return (
    <Figure title={t("How fast the order comes")} note={t("The three measures of the table, joined by lines. A ranking made by luck has half of its pairs in order.")}>
      <Curves
        label={t("Pairs in the right order by duels per song: clear-cut tastes go from 78 to 95 percent, close ones from 70 to 88 percent.")}
        x={{ title: t("Duels per song"), from: 2, to: 20, ticks: [2, 10, 20] }}
        y={{ title: t("Pairs in the right order"), from: 0.5, to: 1, ticks: [0.5, 0.6, 0.7, 0.8, 0.9, 1], format: rounded }}
        curves={[
          { name: t("Clear-cut tastes"), ...PURPLE, value: joined([[2, 0.781], [10, 0.929], [20, 0.953]]) },
          { name: t("Close tastes"), ...ORANGE, value: joined([[2, 0.702], [10, 0.84], [20, 0.883]]) },
        ]}
        at={10}
        format={rounded}
        place={duelsPerSong}
      />
    </Figure>
  );
}
