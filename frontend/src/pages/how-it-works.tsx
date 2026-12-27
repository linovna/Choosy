import { ChevronRightIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { HowWord, MATHS_PATH } from "@/components/how-link";
import { RecordDisc } from "@/components/ranking-badge";
import { Slider } from "@/components/ui/slider";
import type { RecordName } from "@choosy/shared/api";
import { percent } from "@choosy/shared/format";
import { MIX_DUELS } from "@choosy/shared/mix";
import { chanceToWin, doseOf, duelsForRecords, RULES } from "@choosy/shared/rules";

const SECTIONS = [
  ["answers", "Your answers"],
  ["ratings", "Ratings"],
  ["duels", "Choice of the duels"],
  ["doses", "Doses"],
  ["records", "Records"],
  ["everyone", "Everyone"],
  ["friends", "With friends"],
  ["mix", "The mix"],
  ["final", "The final"],
] as const;

/**
 * How everything is calculated: the short answer first, the exact one behind "The details". The rules are in
 * docs/ranking-rules.md and docs/social-rules.md: a change there changes this page too.
 */
export function HowItWorksPage() {
  return (
    <div className="max-w-2xl">
      <title>How it works · Choosy</title>
      <header className="pb-10">
        <p className="text-lg text-muted-foreground">Where the ratings, the duels and the records come from.</p>
        <nav aria-label="On this page" className="mt-5 flex flex-wrap gap-2">
          {SECTIONS.map(([id, title]) => (
            <a key={id} href={`#${id}`} className="rounded-full bg-foreground/5 px-3.5 py-1.5 text-sm font-semibold transition-colors hover:bg-foreground/10">
              {title}
            </a>
          ))}
        </nav>
      </header>

      <div className="flex flex-col gap-16">
        <Section id="answers">
          <p>You never give a song a mark. You only say which of two you prefer, and each answer says something about the gap between them.</p>
          <dl className="grid gap-x-6 gap-y-3 rounded-3xl bg-card p-6 text-base sm:grid-cols-[auto_1fr]">
            <Answer name="Better">This song goes above the other.</Answer>
            <Answer name="Much better">It goes far above.</Answer>
            <Answer name="Can't choose">They are worth about the same: their ratings come closer.</Answer>
            <Answer name="Skip">You don't know one of them. Nothing changes, and both stay away for {RULES.SKIP_REST} duels.</Answer>
          </dl>
          <Details maths="answers">
            <p>
              “Much better” does not mean the same for everyone. It starts as a gap of about {RULES.STRONG_GAP} points, then the app learns yours
              from your answers: if you say it all the time, it means less.
            </p>
            <p>“Can't choose” is read the same way: how close two songs must be depends on how often you say it.</p>
            <p>Undo takes your last duel out, and the ratings are calculated again without it.</p>
          </Details>
        </Section>

        <Section id="ratings">
          <p>
            Every song starts at {RULES.START_RATING}. The app then looks for the ratings that best explain all your answers at once. Their order
            does not matter: your last duel counts as much as your first.
          </p>
          <p>The gap between two ratings is a prediction: how likely you are to prefer one to the other.</p>
          <GapDemo />
          <Details maths="model">
            <p>
              The scale is the one of chess: 400 points ahead is ten wins for one loss. The chance to win is{" "}
              <Formula>1 / (1 + 10^(−gap / 400))</Formula>. The method is known as the Bradley–Terry model.
            </p>
            <p>
              A rating stays near {RULES.START_RATING} until enough duels pull it away, so one lucky win does not make a favourite. How far apart
              the ratings spread is learned for each album or playlist.
            </p>
            <p>
              When you rank alone, an answer moves its two songs at once. The others follow from time to time, about once every song has had another
              duel: a song can move a little without having played.
            </p>
            <p>
              <Term>A duel that comes back.</Term> If you always give the same answer to the same two songs, giving it again proves nothing new: it
              counts for less. How much less is learned from your answers.
            </p>
            <p>
              <Term>The margin.</Term> 1240 ±90 means that the real rating is most likely between 1150 and 1330. This is not a
              guarantee: with ordinary tastes, it holds a little over nine times out of ten, and less often
              with very clear-cut tastes. It shrinks as you play. You can show it from the settings.
            </p>
            <p>
              <Term>Tied for now.</Term> Two songs are tied when their ratings are nearly the same, so that their order is a toss-up. With ±100
              each, that is within 3 or 4 points. It is rare: elsewhere, the margins say how sure the order is. The closest songs are put together first, and all the songs of a group are tied with each other.
            </p>
            <p>
              <Term>A song that stands out.</Term> Once every song is placed, the page says when the first one is further ahead than in{" "}
              {percent(1 - RULES.STANDOUT_BELOW)} of ordinary rankings.
            </p>
            <p>
              <Term>Over the years.</Term> Tastes move. A year after the first duel, the ratings become new starting points, and the older duels no
              longer weigh on them.
            </p>
          </Details>
        </Section>

        <Section id="duels">
          <p>
            Each duel is chosen to teach as much as possible: the song that has played least, against the one with the closest rating. When one is
            far ahead, your answer is known in advance.
          </p>
          <p>One duel in {1 / RULES.SURPRISE_CHANCE} is a surprise: two songs at random.</p>
          <Details maths="matchmaking">
            <p>
              New songs go first, until they have played {RULES.PLACEMENT_MATCH_THRESHOLD} duels. After that, the best{" "}
              {percent(RULES.FAVOURITE_SHARE)} play {RULES.FAVOURITE_BOOST} times as often as the others, since their order matters most.
            </p>
            <p>
              Each time two songs have already met counts as {RULES.MEETING_COST} more points between them, so the same pair does not come back
              while there is a better one.
            </p>
            <p>Which song is on the left is drawn at random.</p>
          </Details>
        </Section>

        <Section id="doses">
          <p>
            Hearing the same songs over and over is tiring. So in one dose, a song plays {RULES.DUELS_PER_DOSE} duels at most, and two songs meet only
            once. When no pair is left, the app suggests ranking something else. You can always keep going: another dose begins.
          </p>
          <Details>
            <p>
              A dose is about one duel per song: 12 for an album of 12. From {RULES.LONG_PLAYLIST} songs, that would be too long, and the pause comes
              every {RULES.DUELS_BEFORE_PAUSE} duels instead.
            </p>
            <p>After more than an hour without a duel, you start afresh. Leaving the page changes nothing.</p>
            <p>A song may play twice in a row, never three times, unless there are too few of them.</p>
            <p>
              Two exceptions: a song added to a ranking already settled may play more, to find its place. And a short first dose may last one more
              duel, so that it ends with a top three.
            </p>
          </Details>
        </Section>

        <Section id="records">
          <p>
            A ranking earns a record once every one of its songs has played enough: {duelsForRecords(2).map((r) => r.rounds).join(", then ")} duels.
            The song that played least decides.
          </p>
          <RecordsDemo />
          <Details maths="tests">
            <p>
              The share of pairs in the right order comes from simulated listeners, whose real tastes are known, on an album of 12 songs. It is lower
              when someone likes all the songs about the same, higher when their tastes are clear-cut.
            </p>
            <p>From gold to diamond, the order gains a little, and the ratings come about twice as close to the real ones. Even a diamond is not perfect.</p>
            <p>A song added to a playlist takes the record back until it has caught up.</p>
          </Details>
        </Section>

        <Section id="everyone">
          <p>
            The popularity of a song is how often someone taken at random prefers it to another song of the album, out of ten. 5 is as often as not.
            A 10 is rare: nearly everyone has to prefer it to nearly every other song.
          </p>
          <p>It follows the gaps, not only the places: a song far ahead scores more than one that is first by a hair. And it compares the songs of one album, never two albums.</p>
          <p>When one, two or three songs are far above all the others, they are everyone's favourites, at the top of the page. Many albums have none.</p>
          <Details maths="everyone">
            <p>
              A precise ranking weighs more than one barely started, up to a limit: nobody weighs like a crowd, however much they play. The more people
              disagree, the closer to 5 everything gets.
            </p>
            <p>
              A ranking counts once its songs have played {RULES.COMPARABLE_FROM} duels on average, and in it, the songs with at least{" "}
              {RULES.COMPARABLE_FROM} duels. A song has no mark until enough people have ranked it.
            </p>
            <p>
              Only public profiles count. Hidden rankings and those of guests are left out. The page says how many people rank it.
            </p>
          </Details>
        </Section>

        <Section id="friends">
          <p>
            <Term>The ranking of friends.</Term> Everyone has their own ranking. When friends and you have played enough on the same album or playlist,
            “Friends” puts all your duels together, and says who counts. One person, one voice: playing ten times more does not weigh ten times more.
            Of a playlist, only the songs that all of you have are ranked. A hidden ranking or a private profile never counts for the others.
          </p>
          <p>
            <Term>Groups.</Term> A group does the same with people of your choice, friends or not: flatmates, a team, a class. Its ranking is the same for whoever
            looks. Joining is agreeing to count in it, even with a private profile, whose name only the members see. Someone who leaves no longer counts. Whoever makes a group manages it, and can name other
            managers.
          </p>
          <p>
            <Term>Compatibility.</Term> The chance that you and someone else would pick the same of two songs. At 50%, your tastes have nothing to do
            with each other.
          </p>
          <p>
            <Term>What friends rank.</Term> Your friends see on their home page what you ranked lately, unless you hid it or your profile is private.
          </p>
          <Details maths="groups">
            <p>
              Compatibility uses the albums and playlists you both ranked, each on your own, with at least {RULES.MIN_TRACKS} songs in common that
              both of you have played enough.
            </p>
            <p>
              It does not compare places, but how far each song is from the average of your own ranking. A song you both love, or both leave behind,
              brings you closer; one that divides you does the opposite; one you both find ordinary hardly counts.
            </p>
            <p>It starts from 50% and moves away as evidence comes in. With one album in common, it is only an early guess.</p>
            <p>
              Hidden rankings of the other person do not count: the score would give them away. Only a link to compare, which they send or answer, can show it.
            </p>
          </Details>
        </Section>

        <Section id="mix">
          <p>
            A mix draws its duels from everything you rank. Both songs of a duel always come from the same album or playlist, and the next duel comes
            from another one. Each answer counts in that ranking, as if you had opened it.
          </p>
          <Details>
            <p>
              Each ranking has its chances: more when its next record is close, or when you have not played it for long. After a few, the mix comes back
              to those it has met, so that they move forward: about ten rankings in {MIX_DUELS} duels.
            </p>
            <p>
              Never the same ranking twice in a row, seldom the same artist. Now and then, one you never started. A ranking you have heard enough of
              leaves its place to the others.
            </p>
            <p>
              The other mixes keep to one kind of ranking: the closest to a record, those without a duel for {RULES.MIX_FORGOTTEN_DAYS} days, or
              those you never started.
            </p>
          </Details>
        </Section>

        <Section id="final">
          <p>
            A rating only means something inside its own album: 1200 here is not 1200 there. So the songs that stand out most in your rankings meet in
            a final, and the first {RULES.FAVOURITES} are the favourites on your profile.
          </p>
          <Details maths="final">
            <p>
              Up to {RULES.FINALISTS} songs enter, {RULES.FINALISTS_PER_RANKING} per ranking at most, and only one version of a song. What counts is
              how rare such a lead is: how far ahead of the rest the song is, how spread out the others are, and how sure the ratings are.
            </p>
            <p>
              It opens with {RULES.RANKINGS_FOR_A_FINAL} rankings that are far enough along. Yours only: neither hidden nor shared.
            </p>
            <p>
              It is over once each finalist has played {RULES.FINAL_DUELS} duels. Later, a song that stands out more can come and challenge them. Your
              first {RULES.FAVOURITES} only lose their place in a duel.
            </p>
            <p>The duels of the final change no other rating. Before it is over, the favourites of your profile are a guess.</p>
          </Details>
        </Section>
      </div>
    </div>
  );
}

function Section({ id, children }: { id: (typeof SECTIONS)[number][0]; children: ReactNode }) {
  return (
    // The top bar of small screens covers what is right under the edge.
    <section id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-20 flex-col gap-4 text-lg leading-relaxed lg:scroll-mt-8">
      <h2 id={`${id}-title`} className="text-3xl">
        {SECTIONS.find(([section]) => section === id)![1]}
      </h2>
      {children}
    </section>
  );
}

/** `maths`: the section of "The maths" that goes further. */
function Details({ maths, children }: { maths?: string; children: ReactNode }) {
  return (
    <details className="group/details">
      <summary className="-ml-1 inline-flex cursor-pointer list-none items-center gap-1 rounded-full py-1 pr-3 text-sm font-semibold text-primary-text [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon className="size-4 transition-transform group-open/details:rotate-90" aria-hidden />
        The details
      </summary>
      <div className="mt-2 flex flex-col gap-3 border-l-2 border-foreground/10 pl-5 text-base text-muted-foreground">
        {children}
        {maths && (
          <p className="text-sm">
            <HowWord to={`${MATHS_PATH}#${maths}`}>With the formulas</HowWord>
          </p>
        )}
      </div>
    </details>
  );
}

function Answer({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="contents max-sm:block">
      <dt className="font-semibold">{name}</dt>
      <dd className="text-muted-foreground">{children}</dd>
    </div>
  );
}

const Term = ({ children }: { children: ReactNode }) => <strong className="font-semibold text-foreground">{children}</strong>;
const Formula = ({ children }: { children: string }) => <code className="rounded-md bg-foreground/5 px-1.5 py-0.5 text-sm text-foreground">{children}</code>;

/** Two ratings to pull apart, and what the gap predicts: each side takes as much room as its chance. */
function GapDemo() {
  const [gap, setGap] = useState(200);
  // Rounded once: the two sides always make 100.
  const chance = Math.round(chanceToWin(gap) * 100);
  return (
    <figure className="rounded-3xl bg-card p-6">
      <div className="flex h-28 overflow-hidden rounded-2xl font-display text-2xl font-extrabold tabular-nums sm:text-3xl">
        <div className="flex min-w-18 items-center bg-primary pl-4 text-primary-foreground" style={{ width: `${chance}%` }}>
          {chance}%
        </div>
        <div className="flex min-w-18 flex-1 items-center justify-end bg-elevated pr-4">{100 - chance}%</div>
      </div>
      <div className="mt-3 flex justify-between text-sm text-muted-foreground tabular-nums">
        <span>Rated {RULES.START_RATING + gap / 2}</span>
        <span>Rated {RULES.START_RATING - gap / 2}</span>
      </div>
      <Slider label="Gap between the two ratings" value={gap} onChange={setGap} min={-600} max={600} className="mt-3" />
      <figcaption className="text-center text-sm text-muted-foreground" aria-live="polite">
        {gap === 0 ? "No gap: it could go either way" : `${Math.abs(gap)} points apart`}
      </figcaption>
    </figure>
  );
}

/** Pairs in the right order, close tastes then marked ones: docs/ranking/README.md, "What each record is worth". */
const IN_ORDER: Record<RecordName, string> = { gold: "80 to 91%", platinum: "85 to 94%", diamond: "89 to 96%" };

function RecordsDemo() {
  const [tracks, setTracks] = useState(12);
  return (
    <figure className="rounded-3xl bg-card p-6">
      <figcaption className="text-base font-semibold tabular-nums" aria-live="polite">
        With {tracks} songs, {doseOf(tracks)} duels before the first pause
      </figcaption>
      <Slider label="Number of songs" value={tracks} onChange={setTracks} min={5} max={60} className="mt-1" />
      <table className="mt-3 w-full text-left text-base">
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th className="pb-2 font-medium">Record</th>
            <th className="pb-2 text-right font-medium">Duels, at least</th>
            <th className="pb-2 text-right font-medium">Pairs in order</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {duelsForRecords(tracks).map(({ name, duels }) => (
            <tr key={name} className="group">
              <th scope="row" className="py-1.5 font-semibold capitalize">
                <span className="flex items-center gap-3">
                  <RecordDisc record={name} className="size-8" />
                  {name}
                </span>
              </th>
              <td className="text-right font-display text-2xl font-extrabold">{duels}</td>
              <td className="text-right text-muted-foreground">{IN_ORDER[name]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
