import { Article, Aside, H3, P, References, Section, Table } from "@/components/how-it-works-article";
import { AnswersFigure, HoldFigure, InformationFigure, ListenerFigure, RarityFigure, VoicesFigure } from "@/components/how-it-works-figures";
import {
  CautionFigure,
  ClimbFigure,
  CompatibilityFigure,
  DriftFigure,
  FavouritesFigure,
  GapFeltFigure,
  LearningFigure,
  NextDuelFigure,
  ResultsFigure,
  SeatsFigure,
  TiesFigure,
} from "@/components/how-it-works-diagrams";
import { Formula, M } from "@/components/tex";
import { AS_GOOD_AS_ALWAYS } from "@choosy/shared/ranking";
import { RULES } from "@choosy/shared/rules";

/** TeX with figures of the server in it. */
const tex = String.raw;

const SECTIONS = [
  ["model", "A hidden number for each song"],
  ["answers", "Reading an answer"],
  ["information", "What a duel teaches"],
  ["elo", "From Elo to a fit"],
  ["prior", "Before the first duel"],
  ["algorithm", "Finding the ratings"],
  ["simulation", "Watch it learn"],
  ["doubt", "Margins and ties"],
  ["matchmaking", "Choosing the next duel"],
  ["time", "When tastes move"],
  ["standout", "Is the favourite really apart?"],
  ["groups", "Ranking with friends"],
  ["everyone", "What everyone thinks"],
  ["compatibility", "Compatibility"],
  ["final", "The final"],
  ["tests", "How it was tested"],
  ["references", "References"],
] as const;

/**
 * The science of the app, formula by formula, as the server calculates. The models are in `backend/app/services/`, the studies
 * in docs/ranking/: a change there changes this page too.
 */
export function HowItWorksMathsPage() {
  return (
    <Article
      title="The maths"
      intro="The models behind every figure of the app, with their formulas, why they were chosen, and what they cannot do. Some ease with probability helps. The figures can be read without the formulas."
      sections={SECTIONS}
    >
        <Section id="model">
          <P>
            Nobody can say whether a song deserves 14 or 15 out of 20. But anyone can say which of two songs they prefer. The whole system rests on
            turning the second kind of answer into the first kind of number.
          </P>
          <P>
            Suppose that each song <M t="i" /> has a hidden rating <M t="r_i" />: how much you like it. In front of two songs, you do not read these
            ratings. You feel the gap between them, blurred by the moment, the mood, the part of the song you just heard:
          </P>
          <Formula t={tex`u = r_i - r_j + \varepsilon, \qquad \varepsilon \sim \text{Logistic}\!\left(0, \tfrac{1}{\beta}\right), \qquad \beta = \frac{\ln 10}{400}`} />
          <P>
            You prefer <M t="i" /> when <M t="u > 0" />. The logistic law of the noise gives the chance of that in closed form, with{" "}
            <M t="\sigma(x) = 1/(1+e^{-x})" />:
          </P>
          <Formula t={tex`P(i \succ j) = \sigma\big(\beta\,(r_i - r_j)\big) = \frac{1}{1 + 10^{-(r_i - r_j)/400}}`} />
          <GapFeltFigure />
          <P>
            This is the model of Bradley and Terry (1952), and also the expected score in the Elo rating of chess. The two differ in what they do with
            it, as we will see. The 400 is a convention inherited from chess: 400 points ahead is ten wins for one loss. The start at{" "}
            {RULES.START_RATING} is one too, since only gaps have a meaning: add 100 to every rating and no prediction changes.
          </P>
          <Aside title="Why one number is enough">
            The model says that tastes are consistent on average: if you usually prefer A to B and B to C, you prefer A to C even more often. Real
            people sometimes go round in circles. The noise <M t="\varepsilon" /> takes that in, as long as it is hesitation and not a rule.
          </Aside>
        </Section>

        <Section id="answers">
          <P>
            A duel has more than two outcomes. Each answer says in which interval the gap felt <M t="u" /> fell. “Much better” says that it passed a
            threshold <M t="\tau" />; “can't choose”, that it stayed within a margin <M t="m" />.
          </P>
          <Table
            head={["Answer", "Gap felt"]}
            rows={[
              ["Much better", <M key="a" t="u > \tau" />],
              ["Better", <M key="b" t="m < u < \tau" />],
              ["Can't choose", <M key="c" t="-m < u < m" />],
              ["The other one is better", "the mirror of the first two"],
            ]}
          />
          <P>
            For an answer between <M t="a" /> and <M t="b" />, with <M t="d = r_i - r_j" />:
          </P>
          <Formula t={tex`P(a < u < b) = \sigma\big(\beta(d - a)\big) - \sigma\big(\beta(d - b)\big)`} />
          <AnswersFigure />
          <P>
            This is an ordered response model, close to those of Tutz (1986) and Agresti (1992), with the draws of Rao and Kupper (1967). One formula
            reads every answer. It can be seen as a duel against two opponents: a song that is “better” has beaten the other one, and lost to a twin
            of it rated <M t="\tau" /> points higher. Better, but not by that much.
          </P>
          <H3>Your “much better” is not mine</H3>
          <P>
            Counting “much better” as two wins would be simple, and wrong: in our simulations it does worse than reading what it means, because it
            moves the rating without knowing how far. So <M t="\tau" /> is learned for each person, with the ratings. It starts near{" "}
            {RULES.STRONG_GAP} points, with a very open mind:
          </P>
          <Formula t={tex`\ln \tau \sim \mathcal{N}\big(\ln ${RULES.STRONG_GAP},\; ${RULES.STRONG_GAP_DOUBT}^2\big)`} />
          <P>
            After 50 answers, simulated listeners whose real thresholds are 150, 400 and 900 points are read at 187, 439 and 929. Someone who says
            “much better” every time gets a threshold near zero, and their “much better” is then worth an ordinary win. That is why the app does not
            ration it.
          </P>
          <P>
            The margin of the draws comes from how often you draw. Between two equal songs, the model gives{" "}
            <M t="P(\text{draw}) = \tanh(\beta m / 2)" />. The duels are nearly even, since they are chosen so; hence, with a share <M t="q" /> of
            draws:
          </P>
          <Formula t={tex`m = \frac{2}{\beta}\,\operatorname{artanh}(q), \qquad q = \frac{\text{draws}}{\text{answers} + ${RULES.DRAW_WEIGHT}}`} />
          <P>
            The {RULES.DRAW_WEIGHT} imaginary answers keep one early draw from looking like a habit, and <M t="m" /> never exceeds{" "}
            <M t="\tau/2" />.
          </P>
          <H3>The same two songs again</H3>
          <P>
            On a short album, pairs come back. If you hesitate, each answer is a new clue. If you always answer the same, the second one says nothing
            that the first had not. So the <M t="k" /> duels of a pair weigh together
          </P>
          <Formula t={tex`\frac{k}{1 + (k - 1)\,\rho}`} />
          <P>
            duels: all of them when <M t="\rho = 0" />, only one when <M t="\rho = 1" />. Your <M t="\rho" /> is learned. With <M t="p" /> the chance of
            the favourite, two answers to a pair agree by luck with a chance <M t="p^2 + (1-p)^2" />; agreeing more often than that is repeating
            yourself. It starts at {RULES.REPEAT}, a guess worth {RULES.REPEAT_WEIGHT} repeats.
          </P>
          <P>
            For simulated listeners who never change their answers, on 12 songs and after 20 duels per song, the margins then hold 94% of the real
            ratings, instead of 73%. Those who do hesitate lose almost nothing.
          </P>
        </Section>

        <Section id="information">
          <P>
            How much does an answer tell about a gap? Fisher's information measures it: the steeper the chances change with the gap, the more the
            answer says. With only a winner, and <M t="p" /> the chance of the favourite:
          </P>
          <Formula t={tex`I(d) = \beta^2\, p\,(1 - p)`} />
          <P>
            It is largest when <M t="p = \tfrac12" />. A duel whose result is known in advance teaches nothing, which is why the app looks for close
            ones. “Much better” changes the picture: “does it win?” was obvious, “does it win by a lot?” is not.
          </P>
          <InformationFigure />
          <P>
            On an even duel the gain is small, and cannot be large: even a slider giving the exact gap felt would only bring 33% more than a plain
            winner. At 400 points, “much better” makes a duel more than three times as instructive. Such duels are those of the beginning, when
            nothing is known yet, and that is where a ranking needs help.
          </P>
          <H3>The wall nobody passes</H3>
          <P>
            The bound of Cramér and Rao turns information into a limit. After <M t="n" /> even duels with a winner, against opponents whose ratings
            are known, no unbiased method can do better than:
          </P>
          <Formula t={tex`\text{error} \;\ge\; \frac{2}{\beta \sqrt{n}} \approx \frac{347}{\sqrt{n}} \text{ points}`} />
          <Table head={["Duels per song", "5", "10", "20", "40"]} rows={[["Smallest error", "155", "110", "78", "55"]]} />
          <P>
            Twice as precise costs four times the duels. Two songs 10 points apart cannot be told apart in a reasonable time by anyone, however clever
            the algorithm. Knowing what is said before the first duel and “much better” help to go under these figures, not to escape the square root.
          </P>
          <P>
            Another way to see it: 50 songs can be ordered in <M t="50!" /> ways, so finding the right one takes{" "}
            <M t="\log_2 50! \approx 214" /> bits. A duel brings one bit at most. Someone who never hesitates would still need 4.3 duels per song.
          </P>
        </Section>

        <Section id="elo">
          <P>
            The first versions of Choosy used the Elo of chess. After each duel, with <M t="p" /> the chance that was given to the winner:
          </P>
          <Formula t={tex`r_{\text{winner}} \mathrel{+}= K\,(1 - p), \qquad r_{\text{loser}} \mathrel{-}= K\,(1 - p)`} />
          <P>
            A surprise moves the ratings a lot, an expected result hardly. This rule is more than a recipe: the slope of the log-likelihood of the
            duel is
          </P>
          <Formula t={tex`\frac{\partial}{\partial r_{\text{winner}}} \ln \sigma\big(\beta(r_{\text{winner}} - r_{\text{loser}})\big) = \beta\,(1 - p)`} />
          <P>
            So Elo takes <em>one step uphill</em>, of fixed length, on the likelihood of the last duel only, then forgets it. It is perfect for chess,
            where players change and tournaments never end. For a person who sorts an album in fifty answers, it has two flaws.
          </P>
          <P>
            <strong>It squeezes.</strong> Ratings leave the start slowly. After <M t="n" /> even duels, with <M t="K = 32" />, they have gone about{" "}
            <M t="1 - e^{-n/22}" /> of the way: 37% after ten duels.
          </P>
          <P>
            <strong>It never settles.</strong> Even when every rating is right, each duel still moves them. The noise that remains has a standard
            deviation of
          </P>
          <Formula t={tex`\sqrt{\frac{K}{2\beta}} \approx 53 \text{ points for } K = 32`} />
          <P>
            whatever the number of duels. A smaller <M t="K" /> calms the noise and slows the start by as much. No constant gives both.
          </P>
          <P>
            Choosy now climbs all the way instead of taking one step. It keeps every duel, and looks for the ratings that make <em>all</em> the
            answers together the most likely. A win against a song rated low at the time, which proved to be a favourite later, is then worth what it
            should. And the order of the duels no longer matters.
          </P>
          <Table
            caption="50 songs, clear-cut tastes spread by 520 points, 20 duels per song, 100 simulated rankings or more"
            head={["Reading", "Pairs in order", "Typical error"]}
            rows={[
              ["Elo, K = 32", "92.5%", "415"],
              ["Fit on all the duels", "94.5%", "174"],
              ["The same, with “much better”", "95.6%", "104"],
            ]}
          />
          <LearningFigure />
          <P>
            The lesson of this table came as a surprise to us: <em>the order is easy, the scale is hard</em>. Every serious method finds nearly the
            same order. What they disagree on is by how much a song is preferred.
          </P>
        </Section>

        <Section id="prior">
          <P>
            A song that has won its only duel would, by likelihood alone, be infinitely good. Something must be believed before the answers. Here: a
            song is probably ordinary, and sometimes far from it.
          </P>
          <P>
            With <M t={tex`\mu_i = r_i - ${RULES.START_RATING}`} />, the app maximises the likelihood of the answers times this belief:
          </P>
          <Formula
            t={tex`\hat{\mu} = \arg\max_{\mu} \; \sum_{\text{duels}} \ln P(\text{answer} \mid \mu) \;-\; \sum_i \frac{\nu + 1}{2} \ln\!\left(1 + \frac{\mu_i^2}{\nu s^2}\right), \qquad \nu = ${RULES.TAIL_DEGREES}`}
          />
          <P>
            The second sum is a Student law with {RULES.TAIL_DEGREES} degrees of freedom. A normal law would be the usual choice, and is the wrong one
            here: it pulls a song back in proportion to its lead, so it shaves the one that really stands out. The tail of Student is heavier. It
            holds the ordinary songs, and lets the exceptional one go.
          </P>
          <HoldFigure />
          <P>
            In simulated lists of 50 songs with one far ahead, after 10 duels per song with “much better”, the normal law finds 62% of its real lead,
            and the Student law 87%. The price is a few points of error on ordinary lists. A favourite that fails to stand out is a visible mistake; a
            few points are not.
          </P>
          <H3>The spread is learned too</H3>
          <P>
            The spread <M t="s" /> says how different your songs are for you. It matters more than it seems, because close duels say almost nothing
            about it. Multiply every gap by a factor: what a duel says of this factor is proportional to <M t="d^2\,p(1-p)" />, which is zero between
            two equal songs. At the start, the scale of the ratings comes from what was assumed, not from the answers.
          </P>
          <P>So it is estimated with the ratings, at each pass:</P>
          <Formula
            t={tex`s^2 \leftarrow \frac{${RULES.SPREAD_WEIGHT} \times ${RULES.SPREAD}^2 + \sum_i w_i\,(\mu_i^2 + \sigma_i^2)}{${RULES.SPREAD_WEIGHT} + n}, \qquad w_i = \frac{\nu + 1}{\nu + \mu_i^2 / s^2}`}
          />
          <P>
            This is a step of expectation–maximisation. The weights <M t="w_i" /> are those of the Student law: a song far from the others counts less
            in the spread, so one favourite does not make the whole album look contrasted. The doubt <M t="\sigma_i^2" /> is there because a rating
            that is not settled looks closer to the middle than it is. And {RULES.SPREAD_WEIGHT} imaginary songs hold the result near {RULES.SPREAD}{" "}
            points while there is little to learn from.
          </P>
        </Section>

        <Section id="algorithm">
          <P>
            No formula gives the maximum at once. The app climbs towards it one song at a time, the others staying where they are. For song{" "}
            <M t="i" />, each of its duels gives a slope and a curvature. With <M t="A = \sigma(\beta(d-a))" /> and{" "}
            <M t="B = \sigma(\beta(d-b))" />:
          </P>
          <Formula t={tex`g = \beta\,(1 - A - B), \qquad c = \beta^2 \big[A(1-A) + B(1-B)\big]`} />
          <P>
            For a plain win, <M t="a = 0" /> and <M t="b = \infty" />, so <M t="g = \beta(1-p)" />: the correction of Elo, again. The song then makes
            a step of Newton, where <M t="h_i = w_i / s^2" /> is the hold of the belief:
          </P>
          <Formula
            t={tex`\mu_i \leftarrow \mu_i + \frac{\sum g - h_i\,\mu_i}{\sum c + h_i}, \qquad \sigma_i^2 = \frac{1}{\sum c + h_i}`}
          />
          <P>
            A step never exceeds <M t="1/\beta \approx 174" /> points, so that the climb cannot overshoot. One pass over the songs, then one step for
            the spread and one for <M t="\tau" />; {RULES.FULL_SWEEPS} passes make a refit. It starts from the ratings already there, so it only has a
            short way to go.
          </P>
          <ClimbFigure />
          <H3>Between two refits</H3>
          <P>
            Refitting everything at each answer would be a waste. When you rank alone, an answer first moves its two songs only, with{" "}
            {RULES.PAIR_SWEEPS} steps each, from their own duels. Everything is refitted once per round, which is one duel per song on average. The
            result is the same within a few points.
          </P>
          <P>
            One exception to the maths, on purpose: the song you just preferred never goes down at that moment, nor the other one up. The calculation
            can ask for it, for instance when “better” comes where “much better” was expected. It is right, but looks like a mistake. That part waits
            for the next refit.
          </P>
        </Section>

        <Section id="simulation">
          <P>
            Here is the real algorithm, at work in your browser. It does not know the tastes of this listener. You do: they are on the horizontal
            axis. Add duels and watch the dots reach the diagonal, then compare with the Elo of chess on the same answers.
          </P>
          <ListenerFigure />
          <P>
            The Elo puts the songs nearly in the right order, but flat: its dots lie on a gentler slope than the diagonal. That is the squeeze. With
            many duels, it opens up, and keeps trembling.
          </P>
        </Section>

        <Section id="doubt">
          <P>
            The <M t="\sigma_i" /> above is the doubt on a rating, the width of the peak that was climbed: a sharp one leaves little room for other
            values. The margin shown in the app is <M t="\pm 2\sigma_i" />, which would hold the real rating 95 times out of 100 if the model were
            perfect.
          </P>
          <P>Two songs are told apart when their gap exceeds twice its own doubt:</P>
          <Formula t={tex`|r_i - r_j| > 2\sqrt{\sigma_i^2 + \sigma_j^2}`} />
          <P>
            On simulated lists of 50 songs, 36 to 60% of the pairs are told apart after 10 duels per song, and 98 to 99.9% of those are in the right
            order. “This one is above that one” is much safer to say than “by so many points”, without ever being certain: on a
            short album, after 5 duels per song, about one in twenty is wrong when you like the songs almost equally.
          </P>
          <P>
            Not being sure is not a tie. Just under that limit, the first song is really above the other about 98 times out of 100. Songs are only tied for
            now when their order is a toss-up, right 52 times out of 100 at best. Their gap is then under a twentieth of its own doubt:
          </P>
          <Formula t={tex`|r_i - r_j| \le ${RULES.TIED_WITHIN}\,\sqrt{\sigma_i^2 + \sigma_j^2}`} />
          <TiesFigure />
          <P>
            Being tied is not transitive: A can be tied with B, and B with C, while A is above C. Linking neighbours would tie the whole list
            together. So the closest songs are put together first, then the groups that they make, as long as <em>all</em> the songs of a group are tied
            with each other. Everything is tied before the first duels, and hardly anything after a few. A list of a hundred songs takes longer: its
            ratings are closer together.
          </P>
          <Aside title="What the margin does not say">
            It is not a guarantee. With clear-cut tastes, the spread is underestimated at first, and the margins with it: in our simulations they
            hold 51% of the real ratings after 2 duels per song, 74% after 10, 82% after 20. With closer tastes, they hold 92 to 94% from the
            start. The order is reliable well before the size of the gaps.
          </Aside>
        </Section>

        <Section id="matchmaking">
          <P>
            Which duel next? The first song is the one that has played least, where the best {RULES.FAVOURITE_SHARE * 100}% are allowed{" "}
            {RULES.FAVOURITE_BOOST} times as many duels. The second is the closest one, with a price on the pairs that have already met:
          </P>
          <Formula
            t={tex`i = \arg\min_i \frac{n_i}{f_i}, \qquad f_i \in \{1, ${RULES.FAVOURITE_BOOST}\} \qquad j = \arg\min_{j \ne i} \; |r_i - r_j| + ${RULES.MEETING_COST}\,k_{ij}`}
          />
          <NextDuelFigure />
          <P>
            where <M t="n_i" /> counts the duels of a song and <M t="k_{ij}" /> the past meetings of a pair. It may look crude next to what
            information theory offers: compute, for every possible pair, how much its answer should teach, and ask for the best one. We tried it.
          </P>
          <Table
            caption="Pairs in the right order, 50 songs with close tastes, only a winner, 200 simulated rankings. Differences under 0.6 mean nothing."
            head={["Choice of the duels", "2 duels per song", "10 duels per song"]}
            rows={[
              ["Least played, closest rating", "68.0%", "82.2%"],
              ["The most instructive pair", "67.6%", "82.2%"],
              ["Thompson sampling", "67.8%", "81.5%"],
              ["Random pairs", "67.0%", "80.9%"],
              ["Merge sort, repeated", "67.7%", "81.0%"],
              ["Quicksort, repeated", "62.3%", "79.8%"],
            ]}
          />
          <P>
            All the sensible choices are equal, and even random pairs are not far. How the answers are read matters more than which ones are asked. The simple rule has another merit:
            the most instructive pair is nearly always made of close ratings, so a song alone at the top stops playing, just when one wants to know how far
            ahead it is. Starting from the song that played least makes that impossible.
          </P>
          <H3>Why not sort, as computers do?</H3>
          <P>
            Sorting algorithms need very few comparisons, and believe each answer for good. With someone who hesitates, a wrong turn at the first
            comparison sends a song to the wrong half of the list, and nothing brings it back. Binary insertion, nearly perfect for a listener who is
            never wrong, stays around 75% of pairs in order with a real one whose tastes are close.
          </P>
          <H3>The use of surprises</H3>
          <P>
            One duel in {1 / RULES.SURPRISE_CHANCE} is drawn at random. It is there for the pleasure of not guessing what comes next, and costs about
            one point of order at the very start. It pays back later: random pairs are often far apart, and far duels are the ones that measure the
            scale.
          </P>
        </Section>

        <Section id="time">
          <P>
            All duels count the same, whatever their order. But in three years you will not have the tastes of today. The usual cure is to let old
            answers fade. In our simulations it is the wrong one: fewer useful duels remain, so the ratings shrink towards the middle even when
            nothing has changed.
          </P>
          <P>
            Choosy works by periods of a year instead. When one ends, the ratings found become the new starting points, each with its own doubt. That
            doubt then grows with the months <M t="t" />, up to the one of a song that has never played:
          </P>
          <Formula t={tex`\mu_i \sim \mathcal{N}\!\left(\mu_i^{\text{old}},\; \min\big(\sigma_i^2 + ${RULES.DRIFT}^2\,t,\; s^2\big)\right)`} />
          <DriftFigure />
          <P>
            It is a random walk: each month adds an independent drift of {RULES.DRIFT} points, and variances add up. The Glicko system of chess has
            the same idea for players who stop playing. What was sure becomes less so, and new answers weigh more, without throwing anything away.
          </P>
          <P>
            In a simulated return after a year away, with some tastes that jumped by 300 points, the error on these songs after six months of light
            playing is 208 points, against 273 for a fit on the whole history. The {RULES.DRIFT} points are an assumption: only real people, over
            years, can tell how fast tastes move.
          </P>
        </Section>

        <Section id="standout">
          <P>
            The first of a list is always ahead: someone has to be. The question is whether it is <em>more</em> ahead than chance explains. And
            chance depends on the number of songs: the best of 12 ordinary songs is on average 1.6 standard deviations above the mean, the best of
            100 is 2.5. “Two deviations above the mean” would flag nearly every long playlist.
          </P>
          <P>
            The test is the one of Grubbs (1969) for outliers. Leave the first song out, and take the mean <M t="m" /> and the variance{" "}
            <M t="v" /> of the <M t="n - 1" /> others, so that it cannot hide its own lead. Then:
          </P>
          <Formula t={tex`t = \frac{r_1 - m}{\sqrt{v\left(1 + \frac{1}{n-1}\right) + \sigma_1^2}}, \qquad p = P(T_{n-2} > t), \qquad \text{rarity} = 1 - (1 - p)^n`} />
          <P>
            <M t="T_{n-2}" /> follows a Student law, because the spread is itself estimated on few songs. <M t="\sigma_1" /> makes a lead that is not
            established less surprising. And the power <M t="n" /> is the heart of it: the first is the best of <M t="n" /> draws, not a song chosen
            in advance.
          </P>
          <RarityFigure />
          <P>
            The page announces a favourite when the rarity is under {RULES.STANDOUT_BELOW * 100}%, and says it as “only one album in so many”. The
            test is strict: with 11 other songs to judge the spread by, a lead has to be very large to be beyond doubt.
          </P>
        </Section>

        <Section id="groups">
          <P>
            Several friends who rank the same music, each on their side. If each duel counted the same, whoever plays most would decide. If each person's ratings were averaged,
            someone with three duels would weigh as much as someone with two hundred. The answer is a model with two levels. For person{" "}
            <M t="u" /> and song <M t="i" />:
          </P>
          <Formula t={tex`r_{ui} = ${RULES.START_RATING} + g_i + \delta_{ui}, \qquad \delta_{ui} \sim \mathcal{N}(0, s_p^2)`} />
          <P>
            <M t="g_i" /> is what the group shares, <M t="\delta_{ui}" /> what this person thinks apart. Every <M t="g" /> and <M t="\delta" /> is
            fitted at once on everyone's duels, and the ranking of “Friends” shows the mean of the personal ratings.
          </P>
          <P>
            What do the duels of one person bring to <M t="g_i" />? If their curvatures add up to <M t="c" />, they weigh, once their own taste has
            been allowed for:
          </P>
          <Formula t={tex`\frac{1}{\frac{1}{c} + s_p^2} \;\le\; \frac{1}{s_p^2}`} />
          <P>
            It has a ceiling. A handful of duels counts almost fully. Hundreds make your own rating precise, but say nothing more of what the others
            think.
          </P>
          <VoicesFigure />
          <P>
            The distance <M t="s_p" /> is learned as the spread is, from a start of {RULES.PERSONAL_SPREAD} points held by {RULES.PERSONAL_WEIGHT}{" "}
            imaginary opinions. A group that agrees pools all its duels; a divided one gets closer to one voice each.
          </P>
        </Section>

        <Section id="everyone">
          <P>
            The common ranking of an album starts from rankings that each person made alone, some precise, some barely started. Medicine has the same
            problem when it combines clinical trials of unequal size, and solves it with a meta-analysis with random effects (DerSimonian and Laird,
            1986). The rating that person <M t="u" /> gives to song <M t="i" /> is read as:
          </P>
          <Formula t={tex`y_{ui} = g_i + a_u + \delta_{ui} + e_{ui}, \qquad \delta_{ui} \sim \mathcal{N}(0, \tau^2), \qquad e_{ui} \sim \mathcal{N}(0, v_{ui})`} />
          <P>
            The common taste <M t="g_i" />; the level <M t="a_u" /> of the person, which means nothing and is free; what they really think apart; and
            the error left by their duels. (This <M t="\tau" /> is a spread between people, not the threshold of “much better”.)
          </P>
          <H3>Taking the caution back</H3>
          <P>
            A personal rating is held near {RULES.START_RATING} until duels say otherwise. Averaging a hundred cautious ratings would give a hundred
            times the same caution, and a flat album. But that hold <M t="h" /> is known, so it can be removed, to find what the duels say by
            themselves:
          </P>
          <Formula t={tex`\frac{1}{v_{ui}} = \frac{1}{\sigma_{ui}^2} - h_{ui}, \qquad y_{ui} = \mu_{ui}\,\frac{v_{ui}}{\sigma_{ui}^2}`} />
          <CautionFigure />
          <P>Each opinion then weighs according to its precision, with the same ceiling as among friends:</P>
          <Formula t={tex`\omega_{ui} = \frac{1}{v_{ui} + \tau^2}, \qquad g_i = \frac{\sum_u \omega_{ui}\,(y_{ui} - a_u)}{\sum_u \omega_{ui} + h_i}`} />
          <P>
            The levels, the common ratings, <M t="\tau" /> and the spread of the album depend on each other, so they are updated in turn, 30 times.
          </P>
          <H3>From ratings to popularity</H3>
          <P>
            The score is the chance that someone taken at random prefers this song to another of the album. People differ, and two people with the
            same common ratings in mind may still disagree, which brings every chance closer to 50%. Averaging a logistic curve over a normal law has
            no exact formula, but a very good approximation (MacKay, 1992):
          </P>
          <Formula
            t={tex`S_i = \frac{1}{n-1} \sum_{j \ne i} \sigma\big(\kappa\,\beta\,(g_i - g_j)\big), \qquad \kappa = \frac{1}{\sqrt{1 + \frac{\pi}{8}\,2\tau^2\beta^2}}`}
          />
          <P>
            Nothing replaces people. With five of them, simulated scores are still wrong by 8 to 10 points of percentage; with a hundred, by 2 to 3.
            And one thing this score cannot say: a song that everyone finds average and one that half of the people love and the other half hates both
            end near 50%.
          </P>
          <P>
            The app shows it out of ten. Read as it is, almost nothing would ever reach 10: there is always someone to prefer another song. So being
            preferred {AS_GOOD_AS_ALWAYS * 100}% of the time counts as always, {Math.round((1 - AS_GOOD_AS_ALWAYS) * 100)}% as never, and the marks are spread evenly in between:
          </P>
          <Formula t={tex`\text{popularity}_i = 5 + 5\,\frac{S_i - 0.5}{${AS_GOOD_AS_ALWAYS} - 0.5}, \quad \text{kept between 0 and 10}`} />
          <H3>One favourite, or several</H3>
          <P>
            An album may have two or three songs far above the rest. The test of <a href="#standout">the favourite that stands out</a> would miss
            them: each one widens the spread that the other is judged by.
          </P>
          <FavouritesFigure />
          <P>
            So the test is repeated, in the spirit of Rosner (1983): the first song against all the others, the second without the first, the third
            without the first two. With <M t="p_k" /> the rarity of the lead of song <M t="k" /> over those below it:
          </P>
          <Formula t={tex`K = \arg\min_{k \le ${RULES.MOST_FAVOURITES}} p_k \quad \text{if} \quad p_K < ${RULES.FAVOURITES_BELOW}`} />
          <P>
            The first <M t="K" /> songs are everyone's favourites. A <M t="k" /> whose song is not told apart from the next one is not considered. On simulated albums of 11
            to 18 songs with precise ratings, when one, two or three songs are 400 points ahead, the right number is found about nine times out of ten.
            In return, about one ordinary album in five is given a favourite that it does not really have.
          </P>
        </Section>

        <Section id="compatibility">
          <P>
            Two people's ratings cannot be compared directly: someone who says “much better” all day does not have stronger feelings. Nor can places:
            between the 4th and the 8th there is sometimes nothing, sometimes a gulf. So each opinion is measured inside its own ranking, on the
            songs that both have rated:
          </P>
          <Formula t={tex`z_i = \frac{r_i - \bar{r}}{\sqrt{\operatorname{Var}(r) + \overline{\sigma^2}}}`} />
          <P>
            +1 is a song you clearly love, 0 an ordinary one, −1 one you leave behind. The doubts are part of the spread: an album barely ranked has
            ratings still close together, and would otherwise look full of strong opinions.
          </P>
          <P>
            With <M t="z" /> for you and <M t="z'" /> for the other person, over every album and playlist <M t="R" /> in common:
          </P>
          <Formula
            t={tex`\rho = \frac{\sum_R \sum_{i \in R} z_i z'_i}{\sum_R W_R + ${RULES.PRIOR_TRACKS}}, \qquad W_R = (n_R - 1)\,V_R\,V'_R, \qquad V_R = \frac{1}{n_R - 1}\sum_{i \in R} z_i^2`}
          />
          <P>
            The numerator grows when you both love, or both leave, the same songs. <M t="V_R" /> is the part of your taste that the duels have
            already shown, from 0 to 1. Dividing by it repairs a known bias: noise in two measures always makes them look less correlated than they
            are. The {RULES.PRIOR_TRACKS} in the denominator are imaginary songs on which you have nothing in common, so that a few lucky matches do
            not make soulmates.
          </P>
          <P>
            A correlation speaks to few people. A theorem of Sheppard (1899) turns it into a chance: for two normal tastes with correlation{" "}
            <M t="\rho" />, the probability to put two songs in the same order is
          </P>
          <Formula t={tex`C = \frac12 + \frac{\arcsin \rho}{\pi}`} />
          <CompatibilityFigure />
          <Table head={["Correlation", "−0.5", "0", "0.3", "0.5", "0.8", "1"]} rows={[["Compatibility", "33%", "50%", "60%", "67%", "80%", "100%"]]} />
          <P>
            This is why 70% is already a lot. With one album in common, the figure is still about 10 points away from the truth, and the app calls it
            an early guess until the weights <M t="W_R" /> add up to {RULES.SURE_FROM}.
          </P>
          <P>
            The songs shown are those of which something is <em>sure</em>. With <M t="e" /> the doubt on <M t="z" />, both love a song when{" "}
            <M t={tex`\min(z - e,\; z' - e') \ge ${RULES.CLEAR}`} />. It divides you when it is above 0 for one, below for the other, and{" "}
            <M t={tex`|z - z'| - \sqrt{e^2 + e'^2} \ge ${RULES.CLEAR_GAP}`} />.
          </P>
        </Section>

        <Section id="final">
          <P>
            No duel links two of your albums. You could add 300 points to every song of one of them without contradicting a single answer. So nothing
            says which of two favourites you prefer, and no amount of data inside the albums ever will. Only new duels between them can: this is the
            final.
          </P>
          <P>
            Who plays it? The songs that stand out most, by the same test as above, with two changes. The doubts on the other songs widen the spread,
            and the power is a square root:
          </P>
          <Formula t={tex`v = \operatorname{Var}(r_{\text{others}}) + \overline{\sigma^2_{\text{others}}}, \qquad \text{chance} = 1 - (1 - p)^{\sqrt{n}}`} />
          <SeatsFigure />
          <P>
            With a power of 1, the first of a list of 100 nearly always passes before the first of 12, and long playlists take half of the seats. With{" "}
            <M t="n" />, both are as common, and being first among a hundred earns nothing. The square root is in between. It is a choice rather than
            a theorem, and the simulations support it: with ten lists, it lets in 59% of the true top five, against 53% with <M t="n" /> and 60% with
            1, while drawing from more lists than the latter.
          </P>
          <P>
            The {RULES.FINALISTS} lowest chances enter, {RULES.FINALISTS_PER_RANKING} per ranking at most. The ratings of the final come from the same
            fit, on its own duels only. A finalist keeps its place unless a newcomer stands out clearly more: its chance is multiplied by{" "}
            {RULES.FINALIST_ADVANTAGE}, so that small moves do not bring challengers every day.
          </P>
          <P>
            {RULES.FINAL_DUELS} duels each make 24 in all, and find about 77% of the best five among the finalists. Twice as many would find 84%.
          </P>
        </Section>

        <Section id="tests">
          <P>
            Nobody's real tastes are written anywhere, so a ranking made by a person can never be checked. A simulated one can. We drew hidden
            ratings, made a listener answer with the noise of the model, and compared what each method found with the truth, over dozens to hundreds of
            rankings each time. The figures of this page come from there.
          </P>
          <P>
            The listeners were not all well-behaved: some twice as hesitant, some who answer at random one time in ten, some generous with “much
            better”, some who say it every time. A method was kept only if it lost to no other by more than the noise on the first answers, and then
            for the precision of its ratings.
          </P>
          <Table
            caption="The whole system as it runs in the app, 50 songs, 100 simulated rankings. Close tastes are spread by 195 points, clear-cut ones by 520."
            head={["Duels per song", "Close tastes: in order", "Error", "Clear-cut: in order", "Error"]}
            rows={[
              ["2", "70.2%", "160", "78.1%", "424"],
              ["10", "84.0%", "100", "92.9%", "155"],
              ["20", "88.3%", "74", "95.3%", "98"],
            ]}
          />
          <ResultsFigure />
          <H3>What remains unknown</H3>
          <P>
            These listeners answer as the model assumes. The comparisons between methods are solid; the percentages themselves are less so for a real
            person. Moods, fatigue and the influence of the song heard first are not in it. How fast tastes move is a guess. And when a ranking stops
            getting better, the limit is often not the algorithm: it is you, who hesitate between two songs you love. That is allowed.
          </P>
        </Section>

        <Section id="references">
          <References list={REFERENCES} />
        </Section>
    </Article>
  );
}

const REFERENCES = [
  ["Bradley, Terry (1952)", "Rank analysis of incomplete block designs: I. The method of paired comparisons", "Biometrika 39"],
  ["Elo (1978)", "The Rating of Chessplayers, Past and Present", "Arco"],
  ["Rao, Kupper (1967)", "Ties in paired-comparison experiments: a generalization of the Bradley-Terry model", "JASA 62"],
  ["Tutz (1986)", "Bradley-Terry-Luce models with an ordered response", "Journal of Mathematical Psychology 30"],
  ["Agresti (1992)", "Analysis of ordinal paired comparison data", "Applied Statistics 41"],
  ["Glickman (1999)", "Parameter estimation in large dynamic paired comparison experiments", "Applied Statistics 48"],
  ["Cortez, Tossounian (2024)", "Convergence and stationary distribution of Elo rating systems", "arXiv:2410.09180"],
  ["Maystre, Grossglauser (2017)", "Just sort it! A simple and effective approach to active preference learning", "ICML"],
  ["Grubbs (1969)", "Procedures for detecting outlying observations in samples", "Technometrics 11"],
  ["Rosner (1983)", "Percentage points for a generalized ESD many-outlier procedure", "Technometrics 25"],
  ["DerSimonian, Laird (1986)", "Meta-analysis in clinical trials", "Controlled Clinical Trials 7"],
  ["MacKay (1992)", "The evidence framework applied to classification networks", "Neural Computation 4"],
  ["Sheppard (1899)", "On the application of the theory of error to cases of normal distribution and normal correlation", "Philosophical Transactions of the Royal Society A 192"],
] as const;
