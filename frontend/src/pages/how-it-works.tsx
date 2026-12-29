import { ChevronRightIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { hundredths } from "@/components/how-it-works-figure";
import { HowWord, MATHS_PATH } from "@/components/how-link";
import { RecordDisc } from "@/components/ranking-badge";
import { Slider } from "@/components/ui/slider";
import type { RecordName } from "@choosy/shared/api";
import { percent, tn } from "@choosy/shared/format";
import { phrase, t } from "@choosy/shared/i18n";
import { MIX_DUELS } from "@choosy/shared/mix";
import { nameOf } from "@choosy/shared/record-names";
import { chanceToWin, doseOf, duelsForRecords, RULES } from "@choosy/shared/rules";

const SECTIONS = [
  ["answers", phrase("Your answers")],
  ["ratings", phrase("Ratings")],
  ["duels", phrase("Choice of the duels")],
  ["doses", phrase("Doses")],
  ["records", phrase("Records")],
  ["everyone", phrase("Everyone")],
  ["friends", phrase("With friends")],
  ["mix", phrase("The mix")],
  ["final", phrase("The final")],
] as const;

/**
 * How everything is calculated: the short answer first, the exact one behind "The details". The rules are in
 * docs/ranking-rules.md and docs/social-rules.md: a change there changes this page too.
 */
export function HowItWorksPage() {
  const [gold, platinum, diamond] = duelsForRecords(2).map(({ rounds }) => rounds) as [number, number, number];
  return (
    <div className="max-w-2xl">
      <title>{t("{page} · Choosy", { page: t("How it works") })}</title>
      <header className="pb-10">
        <p className="text-lg text-muted-foreground">{t("Where the ratings, the duels and the records come from.")}</p>
        <nav aria-label={t("On this page")} className="mt-5 flex flex-wrap gap-2">
          {SECTIONS.map(([id, title]) => (
            <a key={id} href={`#${id}`} className="rounded-full bg-foreground/5 px-3.5 py-1.5 text-sm font-semibold transition-colors hover:bg-foreground/10">
              {t(title)}
            </a>
          ))}
        </nav>
      </header>

      <div className="flex flex-col gap-16">
        <Section id="answers">
          <p>{t("You never give a song a mark. You only say which of two you prefer, and each answer says something about the gap between them.")}</p>
          <dl className="grid gap-x-6 gap-y-3 rounded-3xl bg-card p-6 text-base sm:grid-cols-[auto_1fr]">
            <Answer name={t("Better")}>{t("This song goes above the other.")}</Answer>
            <Answer name={t("Much better")}>{t("It goes far above.")}</Answer>
            <Answer name={t("Can't choose")}>{t("They are worth about the same: their ratings come closer.")}</Answer>
            <Answer name={t("Skip")}>{t("You don't know one of them. Nothing changes, and both stay away for {duels} duels.", { duels: RULES.SKIP_REST })}</Answer>
          </dl>
          <Details maths="answers">
            <p>{t("“Much better” does not mean the same for everyone. It starts as a gap of about {gap} points, then the app learns yours from your answers: if you say it all the time, it means less.", { gap: RULES.STRONG_GAP })}</p>
            <p>{t("“Can't choose” is read the same way: how close two songs must be depends on how often you say it.")}</p>
            <p>{t("Undo takes your last duel out, and the ratings are calculated again without it.")}</p>
          </Details>
        </Section>

        <Section id="ratings">
          <p>{t("Every song starts at {start}. The app then looks for the ratings that best explain all your answers at once. Their order does not matter: your last duel counts as much as your first.", { start: RULES.START_RATING })}</p>
          <p>{t("The gap between two ratings is a prediction: how likely you are to prefer one to the other.")}</p>
          <GapDemo />
          <Details maths="model">
            <p>{t("The scale is the one of chess: 400 points ahead is ten wins for one loss. The chance to win is <f>1 / (1 + 10^(−gap / 400))</f>. The method is known as the Bradley–Terry model.", { f: formula })}</p>
            <p>{t("A rating stays near {start} until enough duels pull it away, so one lucky win does not make a favourite. How far apart the ratings spread is learned for each album or playlist.", { start: RULES.START_RATING })}</p>
            <p>{t("When you rank alone, an answer moves its two songs at once. The others follow from time to time, about once every song has had another duel: a song can move a little without having played.")}</p>
            <p>{t("<b>A duel that comes back.</b> If you always give the same answer to the same two songs, giving it again proves nothing new: it counts for less. How much less is learned from your answers.", { b: term })}</p>
            <p>{t("<b>The margin.</b> 1240 ±90 means that the real rating is most likely between 1150 and 1330. This is not a guarantee: with ordinary tastes, it holds a little over nine times out of ten, and less often with very clear-cut tastes. It shrinks as you play. You can show it from the settings.", { b: term })}</p>
            <p>{t("<b>Tied for now.</b> Two songs are tied when their ratings are nearly the same, so that their order is a toss-up. With ±100 each, that is within 3 or 4 points. It is rare: elsewhere, the margins say how sure the order is. The closest songs are put together first, and all the songs of a group are tied with each other.", { b: term })}</p>
            <p>{t("<b>A song that stands out.</b> Once every song is placed, the page says when the first one is further ahead than in {share} of ordinary rankings.", { share: percent(1 - RULES.STANDOUT_BELOW), b: term })}</p>
            <p>{t("<b>Over the years.</b> Tastes move. A year after the first duel, the ratings become new starting points, and the older duels no longer weigh on them.", { b: term })}</p>
          </Details>
        </Section>

        <Section id="duels">
          <p>{t("Each duel is chosen to teach as much as possible: the song that has played least, against the one with the closest rating. When one is far ahead, your answer is known in advance.")}</p>
          <p>{t("One duel in {often} is a surprise: two songs at random.", { often: 1 / RULES.SURPRISE_CHANCE })}</p>
          <Details maths="matchmaking">
            <p>{t("New songs go first, until they have played {duels} duels. After that, the best {share} play {times} times as often as the others, since their order matters most.", { duels: RULES.PLACEMENT_MATCH_THRESHOLD, share: percent(RULES.FAVOURITE_SHARE), times: RULES.FAVOURITE_BOOST })}</p>
            <p>{t("Each time two songs have already met counts as {cost} more points between them, so the same pair does not come back while there is a better one.", { cost: RULES.MEETING_COST })}</p>
            <p>{t("Which song is on the left is drawn at random.")}</p>
          </Details>
        </Section>

        <Section id="doses">
          <p>{t("Hearing the same songs over and over is tiring. So in one dose, a song plays {duels} duels at most, and two songs meet only once. When no pair is left, the app suggests ranking something else. You can always keep going: another dose begins.", { duels: RULES.DUELS_PER_DOSE })}</p>
          <Details>
            <p>{t("A dose is about one duel per song: 12 for an album of 12. From {long} songs, that would be too long, and the pause comes every {duels} duels instead.", { long: RULES.LONG_PLAYLIST, duels: RULES.DUELS_BEFORE_PAUSE })}</p>
            <p>{t("Your very first set of duels is shorter: {duels} duels, to see what it gives.", { duels: RULES.FIRST_SET_DUELS })}</p>
            <p>{t("After more than an hour without a duel, you start afresh. Leaving the page changes nothing.")}</p>
            <p>{t("A song may play twice in a row, never three times, unless there are too few of them.")}</p>
            <p>{t("Two exceptions: a song added to a ranking already settled may play more, to find its place. And a short first dose may last one more duel, so that it ends with a top three.")}</p>
          </Details>
        </Section>

        <Section id="records">
          <p>{t("A ranking earns a record once every one of its songs has played enough: {gold}, then {platinum}, then {diamond} duels. The song that played least decides.", { gold, platinum, diamond })}</p>
          <RecordsDemo />
          <Details maths="tests">
            <p>{t("The share of pairs in the right order comes from simulated listeners, whose real tastes are known, on an album of 12 songs. It is lower when someone likes all the songs about the same, higher when their tastes are clear-cut.")}</p>
            <p>{t("From gold to diamond, the order gains a little, and the ratings come about twice as close to the real ones. Even a diamond is not perfect.")}</p>
            <p>{t("A song added to a playlist takes the record back until it has caught up.")}</p>
          </Details>
        </Section>

        <Section id="everyone">
          <p>{t("The popularity of a song is how often someone taken at random prefers it to another song of the album, out of ten. 5 is as often as not. A 10 is rare: nearly everyone has to prefer it to nearly every other song.")}</p>
          <p>{t("It follows the gaps, not only the places: a song far ahead scores more than one that is first by a hair. And it compares the songs of one album, never two albums.")}</p>
          <p>{t("When one, two or three songs are far above all the others, they are everyone's favourites, at the top of the page. Many albums have none.")}</p>
          <Details maths="everyone">
            <p>{t("A precise ranking weighs more than one barely started, up to a limit: nobody weighs like a crowd, however much they play. The more people disagree, the closer to 5 everything gets.")}</p>
            <p>{t("A ranking counts once its songs have played {duels} duels on average, and in it, the songs with at least {duels} duels. A song has no mark until enough people have ranked it.", { duels: RULES.COMPARABLE_FROM })}</p>
            <p>{t("Only public profiles count. Hidden rankings and those of guests are left out. The page says how many people rank it.")}</p>
          </Details>
        </Section>

        <Section id="friends">
          <p>{t("<b>The ranking of friends.</b> Everyone has their own ranking. When friends and you have played enough on the same album or playlist, “Friends” puts all your duels together, and says who counts. One person, one voice: playing ten times more does not weigh ten times more. Of a playlist, only the songs that all of you have are ranked. A hidden ranking or a private profile never counts for the others.", { b: term })}</p>
          <p>{t("<b>Groups.</b> A group does the same with people of your choice, friends or not: flatmates, a team, a class. Its ranking is the same for whoever looks. Joining is agreeing to count in it, even with a private profile, whose name only the members see. Someone who leaves no longer counts. Whoever makes a group manages it, and can name other managers.", { b: term })}</p>
          <p>{t("<b>Compatibility.</b> The chance that you and someone else would pick the same of two songs. At 50%, your tastes have nothing to do with each other.", { b: term })}</p>
          <p>{t("<b>What friends rank.</b> Your friends see on their home page what you ranked lately and which songs you prefer, unless you hid it or your profile is private.", { b: term })}</p>
          <Details maths="groups">
            <p>{t("Compatibility uses the albums and playlists you both ranked, each on your own, with at least {songs} songs in common that both of you have played enough.", { songs: RULES.MIN_TRACKS })}</p>
            <p>{t("It does not compare places, but how far each song is from the average of your own ranking. A song you both love, or both leave behind, brings you closer; one that divides you does the opposite; one you both find ordinary hardly counts.")}</p>
            <p>{t("It starts from 50% and moves away as evidence comes in. With one album in common, it is only an early guess.")}</p>
            <p>{t("Hidden rankings of the other person do not count: the score would give them away. Only a link to compare, which they send or answer, can show it.")}</p>
          </Details>
        </Section>

        <Section id="mix">
          <p>{t("A mix draws its duels from everything you rank. Both songs of a duel always come from the same album or playlist, and the next duel comes from another one. Each answer counts in that ranking, as if you had opened it.")}</p>
          <Details>
            <p>{t("Each ranking has its chances: more when you played it lately, and when its next record is close. After a few, the mix comes back to those it has met, so that they move forward: about ten rankings in {duels} duels.", { duels: MIX_DUELS })}</p>
            <p>{t("Never the same ranking twice in a row, seldom the same artist. Now and then, one you never started. A ranking you have heard enough of leaves its place to the others.")}</p>
            <p>{t("The other mixes keep to one kind of ranking: the closest to a record, those you left alone, or those you hardly ranked. Left alone means about {visits} times as long as you usually stay away: a few days if you play every day, weeks if you come now and then.", { visits: RULES.MIX_FORGOTTEN_VISITS })}</p>
          </Details>
        </Section>

        <Section id="final">
          <p>{t("A rating only means something inside its own album: 1200 here is not 1200 there. So the songs that stand out most in your rankings meet in a final, and the first {favourites} are the favourites on your profile.", { favourites: RULES.FAVOURITES })}</p>
          <Details maths="final">
            <p>{t("Up to {finalists} songs enter, {each} per ranking at most, and only one version of a song. What counts is how rare such a lead is: how far ahead of the rest the song is, how spread out the others are, and how sure the ratings are.", { finalists: RULES.FINALISTS, each: RULES.FINALISTS_PER_RANKING })}</p>
            <p>{t("It opens with {rankings} rankings that are far enough along. Yours only: neither hidden nor shared.", { rankings: RULES.RANKINGS_FOR_A_FINAL })}</p>
            <p>{t("It is over once each finalist has played {duels} duels. Later, a song that stands out more can come and challenge them. Your first {favourites} only lose their place in a duel.", { duels: RULES.FINAL_DUELS, favourites: RULES.FAVOURITES })}</p>
            <p>{t("The duels of the final change no other rating. Before it is over, the favourites of your profile are a guess.")}</p>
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
        {t(SECTIONS.find(([section]) => section === id)![1])}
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
        {t("The details")}
      </summary>
      <div className="mt-2 flex flex-col gap-3 border-l-2 border-foreground/10 pl-5 text-base text-muted-foreground">
        {children}
        {maths && (
          <p className="text-sm">
            <HowWord to={`${MATHS_PATH}#${maths}`}>{t("With the formulas")}</HowWord>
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

const term = (words: ReactNode) => <strong className="font-semibold text-foreground">{words}</strong>;
const formula = (words: ReactNode) => <code className="rounded-md bg-foreground/5 px-1.5 py-0.5 text-sm text-foreground">{words}</code>;

/** Two ratings to pull apart, and what the gap predicts: each side takes as much room as its chance. */
function GapDemo() {
  const [gap, setGap] = useState(200);
  // Rounded once: the two sides always make 100.
  const chance = Math.round(chanceToWin(gap) * 100);
  return (
    <figure className="rounded-3xl bg-card p-6">
      <div className="flex h-28 overflow-hidden rounded-2xl font-display text-2xl font-extrabold tabular-nums sm:text-3xl">
        <div className="flex min-w-18 items-center bg-primary pl-4 text-primary-foreground" style={{ width: `${chance}%` }}>
          {hundredths(chance)}
        </div>
        <div className="flex min-w-18 flex-1 items-center justify-end bg-elevated pr-4">{hundredths(100 - chance)}</div>
      </div>
      <div className="mt-3 flex justify-between text-sm text-muted-foreground tabular-nums">
        <span>{t("Rated {rating}", { rating: RULES.START_RATING + gap / 2 })}</span>
        <span>{t("Rated {rating}", { rating: RULES.START_RATING - gap / 2 })}</span>
      </div>
      <Slider label={t("Gap between the two ratings")} value={gap} onChange={setGap} min={-600} max={600} className="mt-3" />
      <figcaption className="text-center text-sm text-muted-foreground" aria-live="polite">
        {gap === 0 ? t("No gap: it could go either way") : tn(Math.abs(gap), "{n} point apart", "{n} points apart")}
      </figcaption>
    </figure>
  );
}

/** Pairs in the right order, close tastes then marked ones: docs/ranking/README.md, "What each record is worth". */
const IN_ORDER: Record<RecordName, { from: number; to: number }> = { gold: { from: 80, to: 91 }, platinum: { from: 85, to: 94 }, diamond: { from: 89, to: 96 } };

function RecordsDemo() {
  const [tracks, setTracks] = useState(12);
  return (
    <figure className="rounded-3xl bg-card p-6">
      <figcaption className="text-base font-semibold tabular-nums" aria-live="polite">
        {t("With {songs} songs, {duels} duels before the first pause", { songs: tracks, duels: doseOf(tracks) })}
      </figcaption>
      <Slider label={t("Number of songs")} value={tracks} onChange={setTracks} min={5} max={60} className="mt-1" />
      <table className="mt-3 w-full text-left text-base">
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th className="pb-2 font-medium">{t("Record")}</th>
            <th className="pb-2 text-right font-medium">{t("Duels, at least")}</th>
            <th className="pb-2 text-right font-medium">{t("Pairs in order")}</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {duelsForRecords(tracks).map(({ name, duels }) => (
            <tr key={name} className="group">
              <th scope="row" className="py-1.5 font-semibold">
                <span className="flex items-center gap-3">
                  <RecordDisc record={name} className="size-8" />
                  {nameOf(name)}
                </span>
              </th>
              <td className="text-right font-display text-2xl font-extrabold">{duels}</td>
              <td className="text-right text-muted-foreground">{t("{from} to {to}%", IN_ORDER[name])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
