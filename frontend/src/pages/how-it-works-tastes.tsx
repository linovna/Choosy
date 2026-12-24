import { Article, Aside, H3, P, References, Section, Table } from "@/components/how-it-works-article";
import {
  AngleFigure,
  FactorsFigure,
  MapFigure,
  NearnessFigure,
  NicheFigure,
  SearchFigure,
  SquaresFigure,
  SuggestionsFigure,
  TableFigure,
  TrustFigure,
} from "@/components/how-it-works-tastes-figures";
import { Formula, M } from "@/components/tex";
import { TASTES } from "@choosy/shared/rules";

const tex = String.raw;

const SECTIONS = [
  ["question", "Comparing with everyone"],
  ["holes", "A table full of holes"],
  ["learning", "Learning the numbers"],
  ["direction", "A taste is a direction"],
  ["closest", "Finding the closest people"],
  ["map", "Drawing the map"],
  ["niche", "Niche or mainstream"],
  ["limits", "What it cannot say"],
  ["references", "References"],
] as const;

/**
 * The science of the taste map and of the people suggested, as `taste_model.py` and `taste_map.py` calculate. The measures are in
 * docs/ranking/vectors.md: a change there changes this page too.
 */
export function HowItWorksTastesPage() {
  return (
    <Article
      title="Tastes"
      intro="How the app knows who has a taste like yours among thousands of people, how it draws them all on one map, and how it tells whether a taste is rare."
      sections={SECTIONS}
    >
      <Section id="question">
        <P>
          The compatibility judges two people well, from the songs that both have ranked. With a crowd, it meets two walls. Ten thousand people make
          50 million pairs, too many to be compared each time. And most of these pairs have no song in common: there is nothing to compare.
        </P>
        <P>
          Yet there is something to find. You love an album that someone else loves too. This person loves another one, which a third person ranked
          just as you would have. You and the third person never met on a song, but the second one links you. With thousands of people, these
          links are everywhere. The question is how to read them all at once.
        </P>
      </Section>

      <Section id="holes">
        <P>
          Put everything in one table: a line per person, a column per song, and in each cell the opinion <M t="z" />, measured inside its ranking in
          standard deviations. Nearly every cell is empty. The calculation looks for the few traits that explain the full cells, and the empty ones
          follow.
        </P>
        <TableFigure />
        <P>
          Nobody said what these traits are. They are not “rock” or “sad”: the app knows no genre, and never listens to the songs. They are only
          what makes some songs loved by the same people.
        </P>
        <FactorsFigure />
        <P>
          Each person <M t="u" /> becomes a vector <M t="p_u" /> of {TASTES.DIMENSIONS} numbers, and each song <M t="i" /> a vector{" "}
          <M t="q_i" />. Their product gives the opinion back:
        </P>
        <Formula t={tex`1 + z_{ui} \;\approx\; p_u \cdot q_i = \sum_{k=1}^{${TASTES.DIMENSIONS}} p_{uk}\, q_{ik}`} />
        <P>
          The 1 is there because ranking a song at all says something: one mostly ranks music one rather likes. Anything from 16 to 48
          numbers does as well. With 64, the calculation starts to learn the noise of the duels by heart.
        </P>
      </Section>

      <Section id="learning">
        <P>
          The best vectors are those that give the table back with the smallest error. Let <M t="y_{ui}" /> be <M t="1 + z_{ui}" /> for a song that
          was ranked, and 0 for the others:
        </P>
        <Formula
          t={tex`\min_{p,\,q} \; \sum_{u,i} c_{ui}\,(y_{ui} - p_u \cdot q_i)^2 + \lambda \Big(\sum_u \lVert p_u \rVert^2 + \sum_i \lVert q_i \rVert^2\Big)`}
        />
        <P>
          An empty cell is not a “no”. It mostly means that the person does not know the song. So it counts {1 / TASTES.UNKNOWN_WEIGHT} times less:{" "}
          <M t="c_{ui} = 1" /> for an opinion, <M t={tex`c_{ui} = ${TASTES.UNKNOWN_WEIGHT}`} /> for a hole. The second part, with{" "}
          <M t={tex`\lambda = ${TASTES.CAUTION}`} />, is the caution: it keeps near zero the vectors about which little is known.
        </P>
        <H3>One side at a time</H3>
        <P>
          Looking for both sides at once is hard. But if the songs were known, the best vector of each person would be the solution of a small system
          of {TASTES.DIMENSIONS} equations, which takes an instant:
        </P>
        <Formula t={tex`p_u = \Big(\sum_i c_{ui}\, q_i q_i^{\top} + \lambda I\Big)^{-1} \sum_i c_{ui}\, y_{ui}\, q_i`} />
        <P>
          And the other way round. So the app starts from songs placed by luck, solves the people, then the songs, then the people again. Each half
          turn can only lower the error. {TASTES.SWEEPS} turns are enough: these are the turns of the figure above. The method is called alternating
          least squares.
        </P>
        <Aside title="The trick that makes it possible">
          The first sum goes through every song, for every person: hundreds of millions of terms. But it is nearly the same for all. Calculate it once
          with the weight of the holes, then correct it for the few songs that this person ranked:{" "}
          <M t={tex`\sum_i c_{ui}\, q_i q_i^{\top} = ${TASTES.UNKNOWN_WEIGHT} \sum_i q_i q_i^{\top}`} />{" "}
          <M t={tex`+\; ${1 - TASTES.UNKNOWN_WEIGHT} \sum_{i \text{ ranked}} q_i q_i^{\top}`} />. The cost no longer depends on the holes.
        </Aside>
        <P>
          Everything is learned again once a day at most. In between, someone who plays only has their own system solved again, with the songs where they are. It takes a
          few milliseconds.
        </P>
      </Section>

      <Section id="direction">
        <P>
          As they are, two vectors can be close because two people <em>know</em> the same music, without agreeing on it. A last change of axes{" "}
          <M t="S" /> keeps only what sets apart the songs of a same ranking. With <M t="\bar{q}_R" /> the mean of the songs of ranking <M t="R" />:
        </P>
        <Formula t={tex`S S^{\top} = \operatorname{mean}_{R,\, i \in R}\, (q_i - \bar{q}_R)(q_i - \bar{q}_R)^{\top} \qquad v_u = \frac{S^{\top} p_u}{\lVert S^{\top} p_u \rVert}`} />
        <P>
          The vector is then brought to length 1. How long it was said how much this person ranks; where it points is what they love. The closeness
          of two people is the cosine of their angle:
        </P>
        <Formula t={tex`v_u \cdot v_w = \cos \theta`} />
        <AngleFigure />
        <P>
          This angle meets the compatibility again. Two people disagree on the songs between their two directions, hence on a share{" "}
          <M t="\theta / \pi" /> of them. They agree on the rest:
        </P>
        <Formula t={tex`1 - \frac{\theta}{\pi} = \frac12 + \frac{\arcsin(\cos \theta)}{\pi}`} />
        <P>
          It is the formula of Sheppard, the one that turns a correlation into a percentage. The cosine plays the part of the correlation, for songs
          that neither of them may have heard.
        </P>
      </Section>

      <Section id="closest">
        <P>
          To find your closest people, one could multiply your vector by everyone's. This is fine for ten thousand people, and slow for a million. The
          app has an index instead, a graph named HNSW. Each person is linked to a few people close to them. A few of them also live on a higher
          floor, where the links are longer.
        </P>
        <SearchFigure />
        <P>
          The search starts at the top, goes to whoever is closer to the taste it looks for, and comes down when nobody is. The high floors cross the
          map in a few jumps, the lowest one finishes the work. It is the old idea of motorways, then roads, then streets. The real index also keeps
          several candidates at a time, so that it does not stop in a dead end.
        </P>
        <Table
          caption="Finding the 60 closest people, on one computer."
          head={["People", "Reading everyone", "With the index", "Found"]}
          rows={[
            ["10,000", "1.3 ms", "0.8 ms", "99.7%"],
            ["100,000", "8.5 ms", "0.8 ms", "98.8%"],
            ["1,000,000", "46 ms", "5.4 ms", "93.1%"],
          ]}
        />
        <P>
          The index may miss someone. It does not matter much here, because it does not have the last word: it finds 60 people, then their compatibility with you
          is calculated in full, on the songs you share.
        </P>
        <SuggestionsFigure />
        <P>
          The gain on the former way, which compared the people with the most music in common, is real and modest: one to three points. The surprise is
          elsewhere. Comparing you with <em>everyone</em> does worse than with 60 people well chosen, 42% against 47% with 10,000 people. Among thousands of scores, some are
          high by luck, and the highest ones are the luckiest.
        </P>
      </Section>

      <Section id="map">
        <P>
          A screen has two dimensions, a taste has {TASTES.DIMENSIONS}. No map can keep every distance. This one gives up the long ones and keeps the neighbours. The
          method is t-SNE (van der Maaten and Hinton, 2008).
        </P>
        <MapFigure />
        <P>
          At step 0, everyone is placed along the two directions in which people differ most, and the families overlap. Then each person pulls their closest
          people towards them, and pushes the others away. For the first {TASTES.EARLY_STEPS} steps, the pull is {TASTES.EARLY_PULL} times too strong, so that the families can cross
          each other before they settle.
        </P>
        <H3>Who is close to whom</H3>
        <P>
          Two things know how close two people are, and each misses something. The vectors see everything you rank, but from afar. The compatibility looks closely,
          but only at the music you share, which is often an album or two. The map uses both: it starts from what the vectors expect, <M t="e_{uw}" />, then
          the music in common corrects it.
        </P>
        <Formula t={tex`c_{uw} = \frac{\text{likeness}_{uw} + ${TASTES.VECTOR_TRACKS}\, e_{uw}}{\text{weight}_{uw} + ${TASTES.VECTOR_TRACKS}} \qquad e_{uw} = a + b \; v_u \cdot v_w`} />
        <P>
          The likeness and the weight are those of the compatibility. <M t="a" /> and <M t="b" /> are measured each day on the people who do share music. The number{" "}
          {TASTES.VECTOR_TRACKS} was chosen on simulated crowds, where the true tastes are known: there, both together are closer to the truth than either alone.
        </P>
        <TrustFigure />
        <H3>What pulls, what pushes</H3>
        <P>
          In the real space, <M t="P_{uw}" /> says how much two people are neighbours: a normal law of their distance, <M t={tex`d_{uw} = \sqrt{1 - c_{uw}}`} />, whose width is chosen for each person so
          that about {TASTES.NEIGHBOURS} people count. On the map, <M t="Q_{uw}" /> says the same of the places <M t="x" />, with another law:
        </P>
        <Formula
          t={tex`P_{w|u} \propto e^{-d_{uw}^2 / 2\sigma_u^2} \qquad Q_{uw} \propto \frac{1}{1 + \lVert x_u - x_w \rVert^2}`}
        />
        <P>The places are moved, step after step, to make the second look like the first. The measure of what separates them is the divergence of Kullback and Leibler:</P>
        <Formula
          t={tex`D = \sum_{u \ne w} P_{uw} \ln \frac{P_{uw}}{Q_{uw}} \qquad \frac{\partial D}{\partial x_u} = 4 \sum_w \frac{(P_{uw} - Q_{uw})\,(x_u - x_w)}{1 + \lVert x_u - x_w \rVert^2}`}
        />
        <P>
          Two people who are closer in truth than on the map attract each other, the others push. The price is uneven: separating two neighbours costs
          a lot, bringing two strangers close costs little.
        </P>
        <NearnessFigure />
        <P>
          The Student law is here for the same reason as in the ratings: its heavy tail lets go. In {TASTES.DIMENSIONS} dimensions there is room for many people at a
          middle distance. In the plane there is not, and everyone would pile up in the centre. With a tail that falls slowly, they can be placed far away
          without paying for it.
        </P>
        <H3>Everyone has a dot</H3>
        <P>
          Written like this, everyone is compared with everyone, at each step. For 50,000 people, that is more than a billion pairs. Two shortcuts avoid it. Only close people
          attract each other, since the pull of the others is nearly zero. And the push, which hardly changes from one place to the next, is
          calculated for a grid laid over the map, where one Fourier transform does it for everyone at once.
        </P>
        <P>
          The map is drawn once a day, the same for everyone, then handed out like the maps of a country. From afar, you receive how many people are in each place. As
          you come closer, the dots arrive by squares, only around what you look at.
        </P>
        <SquaresFigure />
        <P>Each new map starts from the one before, so that the large groups stay where they were. Otherwise you would have to look for yourself every morning.</P>
      </Section>

      <Section id="niche">
        <P>
          A rare taste is one that few people share. “Share” needs a limit: two people share a taste when they are among the{" "}
          {TASTES.CLOSEST_PAIRS * 100}% closest pairs of the crowd. Your company is the share of people within that limit <M t="c" />:
        </P>
        <Formula t={tex`\text{company}(u) = \operatorname{mean}_{w \ne u}\, \big[\, v_u \cdot v_w > c \,\big]`} />
        <NicheFigure />
        <P>
          Your place on the line is the share of people whose company is larger than yours. In the middle of a large family, you are mainstream. In a small family,
          or between two of them, you are niche.
        </P>
        <P>
          Why not a fixed angle? Because with few people the caution <M t="\lambda" /> holds every vector, and everyone looks alike. A part of the
          pairs stays right at every size. You are compared with {TASTES.CROWD.toLocaleString("en")} people drawn by lot rather than with everyone: the share is the same
          within about a point, and the cost does not grow with the crowd.
        </P>
        <Aside title="Niche is not better">
          The line says how many people are near you, not what your taste is worth. It also depends on who uses the app: a taste that is rare here may be common
          elsewhere.
        </Aside>
      </Section>

      <Section id="limits">
        <P>
          <strong>Some neighbours.</strong> A flat map cannot keep everyone in their place: someone close to two far groups is drawn in one of them. The percentage of a
          profile is more exact about two people than the gap between their dots. It may also be low for a neighbour with whom you share little music: the
          map has seen the rest.
        </P>
        <P>
          <strong>Far groups.</strong> On the map, only neighbours mean something. Whether a group is at the top or at the bottom, and how far two groups are,
          says nothing.
        </P>
        <P>
          <strong>Small crowds.</strong> Under {TASTES.MIN_PEOPLE} people the map stays closed, since there is nothing to learn from. With {TASTES.MIN_PEOPLE}, the order from mainstream to niche agrees at
          68% with the true one for people who have ranked three albums, and at 77 to 85% from 1,000 people. With fewer albums, the app calls it an early guess.
        </P>
        <P>
          <strong>Made-up people.</strong> All these measures come from simulated crowds, whose families are tidier than real ones. The order between the
          methods is what to keep.
        </P>
        <P>
          <strong>Private things.</strong> Everyone counts, closed profiles too, for the map to be right. But a dot only gives a name if that profile is open to you, and
          only friends have their picture. Hidden rankings are left out. The artists written on the map need at least ten people each, so
          that a name never points at someone.
        </P>
      </Section>

      <Section id="references">
        <References list={REFERENCES} />
      </Section>
    </Article>
  );
}

const REFERENCES = [
  ["Hu, Koren, Volinsky (2008)", "Collaborative filtering for implicit feedback datasets", "IEEE International Conference on Data Mining"],
  ["Koren, Bell, Volinsky (2009)", "Matrix factorization techniques for recommender systems", "Computer 42"],
  ["Malkov, Yashunin (2020)", "Efficient and robust approximate nearest neighbor search using hierarchical navigable small world graphs", "IEEE Transactions on Pattern Analysis and Machine Intelligence 42"],
  ["van der Maaten, Hinton (2008)", "Visualizing data using t-SNE", "Journal of Machine Learning Research 9"],
  ["Kullback, Leibler (1951)", "On information and sufficiency", "Annals of Mathematical Statistics 22"],
  ["Sheppard (1899)", "On the application of the theory of error to cases of normal distribution and normal correlation", "Philosophical Transactions of the Royal Society A 192"],
] as const;
