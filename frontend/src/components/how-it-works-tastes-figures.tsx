import { Suspense, use, useMemo, useState } from "react";
import { Figure, GREEN, hundredths, asTick, ORANGE, Pending, PURPLE, Result, Results, rounded, Setting } from "@/components/how-it-works-figure";
import { Curves } from "@/components/plot";
import { Button } from "@/components/ui/button";
import { inBackground } from "@/lib/background";
import { cn } from "@/lib/cn";
import { decimal, exact, plural, tn } from "@choosy/shared/format";
import { phrase, t } from "@choosy/shared/i18n";
import { TASTES } from "@choosy/shared/rules";
import { ALBUMS, kept, smallWorld, SONGS_PER_ALBUM, TURNS, walk, type Spot } from "@/lib/taste-maths";

/** The figures of the tastes. Everyone in them is made up. */

const SONGS = ALBUMS * SONGS_PER_ALBUM;

export function TableFigure() {
  const [turn, setTurn] = useState(0);
  const { told, turns } = useMemo(() => smallWorld(), []);
  const { guesses, right } = turns[turn]!;
  const size = 10;
  const gap = 5;
  const left = (song: number) => song * size + Math.floor(song / SONGS_PER_ALBUM) * gap;
  const width = left(SONGS - 1) + size;
  const color = (value: number) => ({
    className: value > 0 ? "fill-line-1" : "fill-line-2",
    opacity: Math.min(Math.abs(value) / 1.4, 1),
  });
  return (
    <Figure
      title={t("Filling the holes")}
      note={t("{people} made-up people and {albums} albums. The app keeps 32 numbers for each person and each song; this figure keeps 3.", { people: told.length, albums: ALBUMS })}
    >
      <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {[
          [t("Loved"), "bg-line-1"],
          [t("Left behind"), "bg-line-2"],
        ].map(([name, fill]) => (
          <span key={name} className="flex items-center gap-2">
            <span className={cn("size-2.5 rounded-xs", fill)} aria-hidden /> {name}
          </span>
        ))}
        <span className="text-muted-foreground">{t("Large: told. Small: guessed.")}</span>
      </div>
      <p className="mb-1 text-xs text-muted-foreground">{t("A line per person, a column per song, albums side by side")}</p>
      <svg
        viewBox={`0 0 ${width} ${told.length * size}`}
        className="w-full"
        role="img"
        aria-label={t("After {turn} turns, the guesses put {share} of the pairs of songs in the right order.", { turn, share: rounded(right) })}
      >
        {told.map((line, person) =>
          line.map((cell, song) => {
            const side = cell === null ? 5 : 9;
            const inset = (size - side) / 2;
            return (
              <g key={`${person}-${song}`}>
                {cell === null && <rect x={left(song) + inset} y={person * size + inset} width={side} height={side} rx={1.5} className="fill-foreground/6" />}
                <rect x={left(song) + inset} y={person * size + inset} width={side} height={side} rx={1.5} {...color(cell ?? guesses[person]![song]!)} />
              </g>
            );
          }),
        )}
      </svg>
      <Setting text={turn ? plural(turn, "turn") : t("Nothing learned")} label={t("Turns of the calculation")} value={turn} onChange={setTurn} max={TURNS} />
      <Results>
        <Result name={t("Guesses: pairs in the right order")}>{rounded(right)}</Result>
      </Results>
    </Figure>
  );
}

/** What the factorization does to the table, as areas: the numbers kept are few. */
export function FactorsFigure() {
  const block = (x: number, y: number, width: number, height: number, fill: string) => <rect x={x} y={y} width={width} height={height} rx={4} className={fill} />;
  const text = "fill-foreground text-[11px]";
  const quiet = "fill-muted-foreground text-[10px]";
  return (
    <Figure title={t("One large table, two small ones")} note={t("For 10,000 people and 50,000 songs, 500 million cells become 1.9 million numbers.")}>
      <svg viewBox="0 0 420 190" className="w-full" role="img" aria-label={t("The table of people by songs is replaced by a tall table of people and a wide table of songs, 32 numbers deep.")}>
        {block(10, 40, 160, 120, "fill-foreground/10")}
        {range(34).map((i) => (
          <rect key={i} x={14 + ((i * 47) % 152)} y={44 + ((i * 29) % 110)} width={6} height={4} rx={1} className={i % 3 ? "fill-line-1" : "fill-line-2"} />
        ))}
        <text x={90} y={30} textAnchor="middle" className={text}>
          {t("Opinions")}
        </text>
        <text x={90} y={178} textAnchor="middle" className={quiet}>
          {t("almost empty")}
        </text>
        <text x={192} y={105} textAnchor="middle" className="fill-foreground text-xl">
          ≈
        </text>
        {block(214, 40, 18, 120, "fill-line-1")}
        <text x={223} y={30} textAnchor="middle" className={text}>
          {t("People // in a drawing")}
        </text>
        <text x={223} y={178} textAnchor="middle" className={quiet}>
          {t("{n} each", { n: 32 })}
        </text>
        <text x={244} y={105} textAnchor="middle" className="fill-foreground text-xl">
          ×
        </text>
        {block(256, 91, 154, 18, "fill-line-3")}
        <text x={333} y={81} textAnchor="middle" className={text}>
          {t("Songs")}
        </text>
        <text x={333} y={127} textAnchor="middle" className={quiet}>
          {t("{n} each", { n: 32 })}
        </text>
      </svg>
    </Figure>
  );
}

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

const AROUND = range(60).map((i) => {
  const angle = i * 2.399963; // the golden angle: evenly spread, without a pattern
  const far = 24 + 70 * Math.sqrt((i + 0.5) / 60);
  return [far * Math.cos(angle), far * Math.sin(angle)] as const;
});

export function AngleFigure() {
  const [angle, setAngle] = useState(50);
  const [you, them] = [angle / 2, -angle / 2].map((degrees) => {
    const turned = ((90 + degrees) * Math.PI) / 180;
    return [Math.cos(turned), Math.sin(turned)] as const;
  });
  const closeness = Math.cos((angle * Math.PI) / 180);
  return (
    <Figure title={t("Two tastes are two directions")} note={t("Each dot is a song. Someone loves the songs on the side of their arrow, and leaves those behind it.")}>
      <svg viewBox="-150 -108 300 216" className="mx-auto w-full max-w-md" role="img" aria-label={t("With {angle} degrees between them, two people agree on {share} of the songs.", { angle, share: rounded(1 - angle / 180) })}>
        {AROUND.map(([x, y], i) => {
          const mine = x * you![0] + y * you![1] > 0;
          const theirs = x * them![0] + y * them![1] > 0;
          return <circle key={i} cx={x} cy={-y} r={3.2} className={mine !== theirs ? "fill-line-2" : mine ? "fill-line-1" : "fill-foreground/30"} />;
        })}
        {[you!, them!].map(([x, y], i) => (
          <g key={i}>
            <line x1={0} y1={0} x2={x * 84} y2={-y * 84} strokeWidth={3} strokeLinecap="round" className="stroke-foreground" />
            <circle cx={x * 84} cy={-y * 84} r={5} className="fill-foreground" />
            <text x={x * 100 + (i ? 4 : -4)} y={-y * 96} textAnchor={i ? "start" : "end"} className="fill-foreground text-[11px] font-semibold">
              {i ? t("Them") : t("You")}
            </text>
          </g>
        ))}
      </svg>
      <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm">
        {[
          [t("Both love"), "bg-line-1"],
          [t("Both leave"), "bg-foreground/30"],
          [t("They disagree"), "bg-line-2"],
        ].map(([name, fill]) => (
          <span key={name} className="flex items-center gap-2">
            <span className={cn("size-2.5 rounded-full", fill)} aria-hidden /> {name}
          </span>
        ))}
      </div>
      <Setting text={t("{angle}° apart", { angle })} label={t("Angle between the two tastes")} value={angle} onChange={setAngle} max={180} />
      <Results>
        <Result name={t("Closeness")}>{decimal(closeness, 2).replace("-", "−")}</Result>
        <Result name={t("Songs they agree on")}>{rounded(1 - angle / 180)}</Result>
      </Results>
    </Figure>
  );
}

const FLOORS = [phrase("Everyone"), phrase("One in five"), phrase("One in twenty-five")];

export function SearchFigure() {
  const [step, setStep] = useState(0);
  const { spots, floors, links, target, path } = useMemo(() => walk(), []);
  const { at, floor, seen } = path[step]!;
  const here = new Set(floors[floor]);
  const x = (spot: Spot) => spot[0] * 400;
  const y = (spot: Spot) => spot[1] * 240;
  return (
    <Figure title={t("Finding one's neighbours without meeting everyone")} note={t("Each dot is a person, placed in the plane here instead of in 32 dimensions. The cross is the taste one looks for.")}>
      <svg viewBox="0 0 400 240" className="w-full" role="img" aria-label={t("Step {step}: {seen} people looked at among {people}.", { step, seen, people: spots.length })}>
        {links[floor]!.map(([a, b]) => (
          <line key={`${a}-${b}`} x1={x(spots[a]!)} y1={y(spots[a]!)} x2={x(spots[b]!)} y2={y(spots[b]!)} strokeWidth={1} className="stroke-foreground/15" />
        ))}
        {spots.map((spot, i) => (
          <circle key={i} cx={x(spot)} cy={y(spot)} r={here.has(i) ? 3 : 2} className={here.has(i) ? "fill-foreground/60" : "fill-foreground/15"} />
        ))}
        <path
          d={path
            .slice(0, step + 1)
            .map((stop, i) => `${i ? "L" : "M"}${x(spots[stop.at]!)} ${y(spots[stop.at]!)}`)
            .join("")}
          fill="none"
          strokeWidth={2.5}
          strokeLinejoin="round"
          className="stroke-line-1"
        />
        <circle cx={x(spots[at]!)} cy={y(spots[at]!)} r={6} className="fill-line-1 stroke-card" strokeWidth={2} />
        <path d={`M${x(target) - 6} ${y(target) - 6}l12 12m0 -12l-12 12`} strokeWidth={2.5} strokeLinecap="round" className="stroke-line-2" />
      </svg>
      <Setting text={t("Step {step}", { step })} label={t("Steps of the search")} value={step} onChange={setStep} max={path.length - 1} />
      <Results>
        <Result name={t("Floor")}>{t(FLOORS[floor]!)}</Result>
        <Result name={t("People looked at")}>
          {t("{seen} of {people}", { seen, people: spots.length })}
        </Result>
      </Results>
    </Figure>
  );
}

/** Measured in docs/ranking/vectors.md, at these numbers of people. */
const MEASURED = [200, 1000, 3000, 10000].map(Math.log10);
const through = (values: number[]) => (x: number) => {
  const next = Math.max(
    1,
    MEASURED.findIndex((at) => at >= x - 1e-9),
  );
  const [from, to] = [MEASURED[next - 1]!, MEASURED[next]!];
  return values[next - 1]! + ((x - from) / (to - from)) * (values[next]! - values[next - 1]!);
};

export function SuggestionsFigure() {
  return (
    <Figure title={t("How close the people suggested are")} note={t("Measured on made-up crowds of four sizes, joined by lines. 100% would be the very same taste.")}>
      <Curves
        label={t("The best possible goes from 60 to 80 percent. The vectors followed by the score reach 33 to 47 percent, a little above music in common.")}
        x={{ title: t("People in the crowd, on a logarithmic scale"), from: MEASURED[0]!, to: 4, ticks: MEASURED, format: (x) => exact(Math.round(10 ** x)) }}
        y={{ title: t("Link between the true tastes"), from: 0, to: 100, ticks: [0, 25, 50, 75, 100], format: hundredths }}
        curves={[
          { name: t("Best possible"), ...GREEN, value: through([60, 70, 75, 80]) },
          { name: t("Vectors, then score"), ...PURPLE, value: through([33.4, 42.8, 44.5, 46.6]) },
          { name: t("Music in common, then score"), ...ORANGE, value: through([32.3, 40.4, 42.2, 44.2]) },
        ]}
        at={3}
        format={(value) => hundredths(Math.round(value))}
        place={(x) => plural(Math.round(10 ** x), "person", "people", exact)}
      />
    </Figure>
  );
}

export function TrustFigure() {
  return (
    <Figure title={t("What the shared music decides")} note={t("Ratings that are still in doubt count for less than a song each.")}>
      <Curves
        label={t("With no song in common, the vectors decide alone. With 40, the shared music decides half. With 120, three quarters.")}
        x={{ title: t("Songs that both have ranked"), from: 0, to: 160, ticks: [0, 40, 80, 120, 160] }}
        y={{ title: t("Part of the closeness"), from: 0, to: 1, ticks: [0, 0.5, 1], format: rounded }}
        curves={[
          { name: t("Vectors"), ...PURPLE, value: (songs) => TASTES.VECTOR_TRACKS / (songs + TASTES.VECTOR_TRACKS) },
          { name: t("Shared music"), ...ORANGE, value: (songs) => songs / (songs + TASTES.VECTOR_TRACKS) },
        ]}
        at={24}
        format={rounded}
        place={(songs) => tn(Math.round(songs), "{n} song in common", "{n} songs in common")}
      />
    </Figure>
  );
}

const NB_SHOWN = [4000, 12_000, 34_000];
/** Where one looks, in shares of the map. */
const LOOKED_AT = { x: 0.56, y: 0.2 };

export function SquaresFigure() {
  const [level, setLevel] = useState(0);
  const side = 2 ** level;
  const view = level === 0 ? { x: 0, y: 0, size: 1 } : { ...LOOKED_AT, size: 0.42 / level };
  const isSeen = (column: number, row: number) =>
    column / side < view.x + view.size && (column + 1) / side > view.x && row / side < view.y + view.size && (row + 1) / side > view.y;
  const cells = Array.from({ length: side * side }, (_, i) => [i % side, Math.floor(i / side)] as const);
  const sent = cells.filter(([column, row]) => isSeen(column, row)).length;
  return (
    <Figure title={t("Only what you look at is sent")} note={t("For 50,000 people spread evenly. In purple, the squares that are asked for; the frame is the screen.")}>
      <svg viewBox="0 0 400 220" className="w-full" role="img" aria-label={t("Level {level}: {sent} of {squares} squares are asked for.", { level: level + 1, sent, squares: cells.length })}>
        {cells.map(([column, row]) => (
          <rect
            key={`${column}-${row}`}
            x={100 + (column * 200) / side + 1.5}
            y={10 + (row * 200) / side + 1.5}
            width={200 / side - 3}
            height={200 / side - 3}
            rx={4}
            className={isSeen(column, row) ? "fill-line-1" : "fill-foreground/10"}
          />
        ))}
        <rect x={100 + view.x * 200} y={10 + view.y * 200} width={view.size * 200} height={view.size * 200} rx={6} strokeWidth={3} className="fill-none stroke-foreground" />
      </svg>
      <Setting text={[t("From afar"), t("Closer"), t("Closest // to what is looked at")][level]!} label={t("How close one looks")} value={level} onChange={setLevel} max={2} />
      <Results>
        <Result name={t("New people on this level")}>{exact(NB_SHOWN[level]!)}</Result>
        <Result name={t("Sent to you")}>{exact(Math.round((NB_SHOWN[level]! * sent) / cells.length))}</Result>
      </Results>
    </Figure>
  );
}

export function NearnessFigure() {
  return (
    <Figure title={t("Why the far ones are let go")} note={t("Both are brought to 1 for two people at the same place.")}>
      <Curves
        label={t("The normal law falls to nearly zero beyond a distance of two. The Student law stays well above it.")}
        x={{ title: t("Distance between two people on the map"), from: 0, to: 5, ticks: [0, 1, 2, 3, 4, 5] }}
        y={{ title: t("Nearness"), from: 0, to: 1, ticks: [0, 0.5, 1], format: asTick }}
        curves={[
          { name: t("Student, on the map"), ...PURPLE, value: (far) => 1 / (1 + far ** 2) },
          { name: t("Normal"), ...ORANGE, value: (far) => Math.exp(-(far ** 2)) },
        ]}
        at={2}
        format={(value) => decimal(value, 2)}
        place={(far) => t("{distance} apart", { distance: decimal(far) })}
      />
    </Figure>
  );
}

let drawn: ReturnType<typeof ask> | undefined;
const ask = () => inBackground("tastes");
/** Two figures show the same crowd: it is drawn once. */
const theCrowd = () => (drawn ??= ask());

const FAMILIES = ["fill-line-1", "fill-line-2", "fill-line-3", "fill-line-4", "fill-line-5"];
/** As large as the drawing allows, with the same scale in both directions. */
function onMap(spots: Spot[]) {
  const ends = [0, 1].map((axis) => [Math.min(...spots.map((spot) => spot[axis]!)), Math.max(...spots.map((spot) => spot[axis]!))] as const);
  const [[left, right], [bottom, top]] = ends as [readonly [number, number], readonly [number, number]];
  const scale = Math.min(376 / (right - left), 226 / (top - bottom));
  return ([x, y]: Spot) => ({ cx: 200 + (x - (left + right) / 2) * scale, cy: 125 - (y - (bottom + top) / 2) * scale });
}

const MAP_TITLE = phrase("Watch the map draw itself");
export const MapFigure = () => (
  <Suspense fallback={<Pending title={t(MAP_TITLE)} className="aspect-[4/3.6]" />}>
    <MapDrawn />
  </Suspense>
);

function MapDrawn() {
  const [moment, setMoment] = useState(0);
  const { families, people, every, moments } = use(theCrowd());
  const spots = moments[moment]!;
  const place = onMap(spots);
  const share = useMemo(() => kept(people, spots), [people, spots]);
  return (
    <Figure
      title={t(MAP_TITLE)}
      note={t("Made-up people from five families of tastes, one colour each, and a few loners in grey. The calculation does not know the families. The axes mean nothing, so they have no title.")}
    >
      <svg viewBox="0 0 400 250" className="w-full" role="img" aria-label={t("After {steps} steps, {share} of the closest neighbours are still neighbours on the map.", { steps: moment * every, share: rounded(share) })}>
        {spots.map((spot, i) => (
          <circle key={i} {...place(spot)} r={4} className={cn("stroke-card", FAMILIES[families[i]!] ?? "fill-foreground/40")} />
        ))}
      </svg>
      <Setting text={plural(moment * every, "step")} label={t("Steps of the drawing")} value={moment} onChange={setMoment} max={moments.length - 1} />
      <Results>
        <Result name={t("True neighbours kept, of the ten closest")}>{rounded(share)}</Result>
      </Results>
    </Figure>
  );
}

const NICHE_TITLE = phrase("Niche or mainstream?");
export const NicheFigure = () => (
  <Suspense fallback={<Pending title={t(NICHE_TITLE)} className="aspect-[4/4.2]" />}>
    <NicheDrawn />
  </Suspense>
);

function NicheDrawn() {
  const { moments, alike, company, ranked } = use(theCrowd());
  const [chosen, setChosen] = useState(ranked[Math.floor(ranked.length / 2)]!);
  const spots = moments.at(-1)!;
  const place = onMap(spots);
  const more = company.filter((share) => share > company[chosen]!).length / (company.length - 1);
  return (
    <Figure title={t(NICHE_TITLE)} note={t("Touch anyone on the map. In purple, the people who share their taste.")}>
      <div className="mb-3 flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => setChosen(ranked[0]!)}>
          {t("The most common")}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => setChosen(ranked.at(-1)!)}>
          {t("The rarest")}
        </Button>
      </div>
      <svg viewBox="0 0 400 250" className="w-full" role="img" aria-label={t("{share} of the people share this taste; {more} have a more common one.", { share: rounded(company[chosen]!), more: rounded(more) })}>
        {spots.map((spot, i) => (
          <g key={i} onClick={() => setChosen(i)} className="cursor-pointer">
            <circle {...place(spot)} r={9} className="fill-transparent" />
            <circle {...place(spot)} r={4} className={cn("stroke-card", alike[chosen]![i] ? "fill-line-1" : "fill-foreground/25")} />
          </g>
        ))}
        <circle {...place(spots[chosen]!)} r={7} strokeWidth={2} className="pointer-events-none fill-foreground stroke-card" />
      </svg>
      <div className="mt-4">
        <div className="relative h-1 rounded-full bg-foreground/20">
          <span className="absolute top-1/2 size-4 -translate-1/2 rounded-full bg-foreground transition-all duration-300" style={{ left: `${more * 100}%` }} />
        </div>
        <div className="mt-3 flex justify-between text-sm text-muted-foreground">
          <span>{t("Mainstream")}</span>
          <span>{t("Niche")}</span>
        </div>
      </div>
      <Results>
        <Result name={t("Share this taste")}>{rounded(company[chosen]!)}</Result>
        <Result name={t("Have a more common one")}>{rounded(more)}</Result>
      </Results>
    </Figure>
  );
}
