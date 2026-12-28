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
import { TASTE, tex } from "@/components/how-it-works-formulas";
import { TASTES_REFERENCES } from "@/components/how-it-works-references";
import { Formula, M } from "@/components/tex";
import { exact } from "@choosy/shared/format";
import { TASTES } from "@choosy/shared/rules";

const SECTIONS = [
  ["question", "Se comparer à tout le monde"],
  ["holes", "Un tableau plein de trous"],
  ["learning", "Apprendre les nombres"],
  ["direction", "Un goût est une direction"],
  ["closest", "Trouver les personnes les plus proches"],
  ["map", "Dessiner la carte"],
  ["niche", "Niche ou mainstream"],
  ["limits", "Ce qu’elle ne peut pas dire"],
  ["references", "Références"],
] as const;

/** "Tastes" in French, paragraph by paragraph as in `how-it-works-tastes.tsx`: a change there changes this one too. */
export default function HowItWorksTastesFrench() {
  return (
    <Article
      title="Les goûts"
      intro="Comment l’appli sait qui a des goûts comme les tiens parmi des milliers de personnes, comment elle les dessine tous sur une seule carte, et comment elle voit si un goût est rare."
      sections={SECTIONS}
    >
      <Section id="question">
        <P>La compatibilité juge bien deux personnes, à partir des titres que les deux ont classés. Avec une foule, elle se heurte à deux murs. Dix mille personnes font 50 millions de paires, trop pour les comparer à chaque fois. Et la plupart de ces paires n’ont aucun titre en commun : il n’y a rien à comparer.</P>
        <P>Pourtant, il y a quelque chose à trouver. Tu adores un album que quelqu’un d’autre adore aussi. Cette personne en adore un autre, qu’une troisième a classé exactement comme tu l’aurais fait. Toi et la troisième personne ne vous êtes jamais croisés sur un titre, mais la deuxième vous relie. Avec des milliers de personnes, ces liens sont partout. La question est de savoir les lire tous à la fois.</P>
      </Section>

      <Section id="holes">
        <P>Mets tout dans un seul tableau : une ligne par personne, une colonne par titre, et dans chaque case l’avis <M t="z" />, mesuré à l’intérieur de son classement en écarts types. Presque toutes les cases sont vides. Le calcul cherche les quelques traits qui expliquent les cases pleines, et les vides suivent.</P>
        <TableFigure />
        <P>Personne n’a dit ce que sont ces traits. Ce n’est pas « rock » ou « triste » : l’appli ne connaît aucun genre, et n’écoute jamais les titres. C’est seulement ce qui fait que certains titres sont aimés par les mêmes personnes.</P>
        <FactorsFigure />
        <P>Chaque personne <M t="u" /> devient un vecteur <M t="p_u" /> de {TASTES.DIMENSIONS} nombres, et chaque titre <M t="i" /> un vecteur <M t="q_i" />. Leur produit redonne l’avis :</P>
        <Formula t={TASTE.product} />
        <P>Le 1 est là parce que classer un titre dit déjà quelque chose : on classe surtout de la musique qu’on aime plutôt bien. De 16 à 48 nombres, le résultat est aussi bon. Avec 64, le calcul commence à apprendre par cœur le bruit des duels.</P>
      </Section>

      <Section id="learning">
        <P>Les meilleurs vecteurs sont ceux qui redonnent le tableau avec la plus petite erreur. Soit <M t="y_{ui}" /> égal à <M t="1 + z_{ui}" /> pour un titre classé, et à 0 pour les autres :</P>
        <Formula t={TASTE.error} />
        <P>Une case vide n’est pas un « non ». Elle veut surtout dire que la personne ne connaît pas le titre. Elle compte donc {1 / TASTES.UNKNOWN_WEIGHT} fois moins : <M t="c_{ui} = 1" /> pour un avis, <M t={tex`c_{ui} = ${TASTES.UNKNOWN_WEIGHT}`} /> pour un trou. La deuxième partie, avec <M t={tex`\lambda = ${TASTES.CAUTION}`} />, est la prudence : elle garde près de zéro les vecteurs dont on sait peu de choses.</P>
        <H3>Un côté à la fois</H3>
        <P>Chercher les deux côtés en même temps est difficile. Mais si on connaissait les titres, le meilleur vecteur de chaque personne serait la solution d’un petit système de {TASTES.DIMENSIONS} équations, ce qui prend un instant :</P>
        <Formula t={TASTE.solution} />
        <P>Et inversement. L’appli part donc de titres placés au hasard, résout les personnes, puis les titres, puis encore les personnes. Chaque demi-tour ne peut que réduire l’erreur. {TASTES.SWEEPS} tours suffisent : ce sont les tours de la figure ci-dessus. La méthode s’appelle les moindres carrés alternés.</P>
        <Aside title="L’astuce qui rend ça possible">
          La première somme passe sur tous les titres, pour chaque personne : des centaines de millions de termes. Mais elle est presque la même pour tout le monde. Calcule-la une fois avec le poids des trous, puis corrige-la pour les quelques titres que cette personne a classés : <M t={tex`\sum_i c_{ui}\, q_i q_i^{\top} = ${TASTES.UNKNOWN_WEIGHT} \sum_i q_i q_i^{\top}`} /> <M t={tex`+\; ${1 - TASTES.UNKNOWN_WEIGHT} \sum_{i \text{ ranked}} q_i q_i^{\top}`} />. Le coût ne dépend plus des trous.
        </Aside>
        <P>Tout est réappris une fois par jour au plus. Entre-temps, pour quelqu’un qui joue, seul son propre système est résolu à nouveau, avec les titres là où ils sont. Ça prend quelques millisecondes.</P>
      </Section>

      <Section id="direction">
        <P>Tels quels, deux vecteurs peuvent être proches parce que deux personnes <em>connaissent</em> la même musique, sans être d’accord dessus. Un dernier changement d’axes <M t="S" /> ne garde que ce qui distingue les titres d’un même classement. Avec <M t="\bar{q}_R" /> la moyenne des titres du classement <M t="R" /> :</P>
        <Formula t={TASTE.direction} />
        <P>Le vecteur est ensuite ramené à une longueur de 1. Sa longueur disait combien cette personne classe ; la direction où il pointe est ce qu’elle aime. La proximité de deux personnes est le cosinus de leur angle :</P>
        <Formula t={TASTE.cosine} />
        <AngleFigure />
        <P>Cet angle retrouve la compatibilité. Deux personnes ne sont pas d’accord sur les titres situés entre leurs deux directions, donc sur une part <M t="\theta / \pi" /> d’entre eux. Elles sont d’accord sur le reste :</P>
        <Formula t={TASTE.agreement} />
        <P>C’est la formule de Sheppard, celle qui transforme une corrélation en pourcentage. Le cosinus joue le rôle de la corrélation, pour des titres qu’aucune des deux n’a peut-être entendus.</P>
      </Section>

      <Section id="closest">
        <P>Pour trouver les personnes les plus proches de toi, on pourrait multiplier ton vecteur par celui de tout le monde. Ça va pour dix mille personnes, et c’est lent pour un million. L’appli a un index à la place, un graphe nommé HNSW. Chaque personne est reliée à quelques personnes proches d’elle. Quelques-unes habitent aussi à un étage plus haut, où les liens sont plus longs.</P>
        <SearchFigure />
        <P>La recherche part du haut, va vers toute personne plus proche du goût cherché, et descend quand il n’y en a plus. Les étages du haut traversent la carte en quelques sauts, le plus bas finit le travail. C’est la vieille idée des autoroutes, puis des routes, puis des rues. Le vrai index garde aussi plusieurs candidats à la fois, pour ne pas s’arrêter dans une impasse.</P>
        <Table
          caption="Trouver les 60 personnes les plus proches, sur un seul ordinateur."
          head={["Personnes", "En lisant tout le monde", "Avec l’index", "Trouvées"]}
          rows={[
            ["10 000", "1,3 ms", "0,8 ms", "99,7 %"],
            ["100 000", "8,5 ms", "0,8 ms", "98,8 %"],
            ["1 000 000", "46 ms", "5,4 ms", "93,1 %"],
          ]}
        />
        <P>L’index peut rater quelqu’un. Ça n’est pas très grave ici, car il n’a pas le dernier mot : il trouve 60 personnes, puis leur compatibilité avec toi est calculée en entier, sur les titres que vous partagez.</P>
        <SuggestionsFigure />
        <P>Le gain sur l’ancienne façon de faire, qui comparait les personnes avec le plus de musique en commun, est réel et modeste : un à trois points. La surprise est ailleurs. Te comparer à <em>tout le monde</em> marche moins bien qu’à 60 personnes bien choisies, 42 % contre 47 % avec 10 000 personnes. Parmi des milliers de résultats, certains sont hauts par chance, et les plus hauts sont les plus chanceux.</P>
      </Section>

      <Section id="map">
        <P>Un écran a deux dimensions, un goût en a {TASTES.DIMENSIONS}. Aucune carte ne peut garder toutes les distances. Celle-ci renonce aux longues et garde les voisins. La méthode est t-SNE (van der Maaten et Hinton, 2008).</P>
        <MapFigure />
        <P>À l’étape 0, tout le monde est placé selon les deux directions où les gens diffèrent le plus, et les familles se chevauchent. Puis chaque personne tire vers elle celles qui lui sont les plus proches, et repousse les autres. Pendant les {TASTES.EARLY_STEPS} premières étapes, l’attraction est {TASTES.EARLY_PULL} fois trop forte, pour que les familles puissent se croiser avant de s’installer.</P>
        <H3>Qui est proche de qui</H3>
        <P>Deux choses savent à quel point deux personnes sont proches, et il manque quelque chose à chacune. Les vecteurs voient tout ce que tu classes, mais de loin. La compatibilité regarde de près, mais seulement la musique que vous partagez, souvent un album ou deux. La carte utilise les deux : elle part de ce que les vecteurs prévoient, <M t="e_{uw}" />, puis la musique en commun le corrige.</P>
        <Formula t={TASTE.closeness} />
        <P>La ressemblance et le poids sont ceux de la compatibilité. <M t="a" /> et <M t="b" /> sont mesurés chaque jour sur les personnes qui partagent vraiment de la musique. Le nombre {TASTES.VECTOR_TRACKS} a été choisi sur des foules simulées, dont on connaît les vrais goûts : là, les deux ensemble sont plus proches de la vérité que chacun tout seul.</P>
        <TrustFigure />
        <H3>Ce qui attire, ce qui repousse</H3>
        <P>Dans l’espace réel, <M t="P_{uw}" /> dit à quel point deux personnes sont voisines : une loi normale de leur distance, <M t={tex`d_{uw} = \sqrt{1 - c_{uw}}`} />, dont la largeur est choisie pour chaque personne afin qu’environ {TASTES.NEIGHBOURS} personnes comptent. Sur la carte, <M t="Q_{uw}" /> dit la même chose des places <M t="x" />, avec une autre loi :</P>
        <Formula t={TASTE.neighbours} />
        <P>Les places sont déplacées, étape après étape, pour que la deuxième ressemble à la première. La mesure de ce qui les sépare est la divergence de Kullback et Leibler :</P>
        <Formula t={TASTE.divergence} />
        <P>Deux personnes plus proches en vrai que sur la carte s’attirent, les autres se repoussent. Le prix est inégal : séparer deux voisins coûte cher, rapprocher deux inconnus coûte peu.</P>
        <NearnessFigure />
        <P>La loi de Student est là pour la même raison que dans les scores : sa queue lourde laisse filer. Dans {TASTES.DIMENSIONS} dimensions, il y a de la place pour beaucoup de monde à une distance moyenne. Dans le plan, il n’y en a pas, et tout le monde s’entasserait au centre. Avec une queue qui descend lentement, on peut les placer loin sans le payer.</P>
        <H3>Un point pour tout le monde</H3>
        <P>Écrit comme ça, tout le monde est comparé à tout le monde, à chaque étape. Pour 50 000 personnes, ça fait plus d’un milliard de paires. Deux raccourcis l’évitent. Seules les personnes proches s’attirent, puisque l’attraction des autres est presque nulle. Et la répulsion, qui change à peine d’un endroit au suivant, est calculée pour une grille posée sur la carte, où une seule transformée de Fourier le fait pour tout le monde à la fois.</P>
        <P>La carte est dessinée une fois par jour, la même pour tout le monde, puis distribuée comme les cartes d’un pays. De loin, tu reçois combien de personnes il y a à chaque endroit. Quand tu te rapproches, les points arrivent par carrés, seulement autour de ce que tu regardes.</P>
        <SquaresFigure />
        <P>Chaque nouvelle carte part de la précédente, pour que les grands groupes restent où ils étaient. Sinon, il faudrait te chercher tous les matins.</P>
      </Section>

      <Section id="niche">
        <P>Un goût rare est un goût que peu de gens partagent. « Partager » demande une limite : deux personnes partagent un goût quand elles sont parmi les {TASTES.CLOSEST_PAIRS * 100} % de paires les plus proches de la foule. Ta compagnie est la part des gens qui sont dans cette limite <M t="c" /> :</P>
        <Formula t={TASTE.company} />
        <NicheFigure />
        <P>Ta place sur la ligne est la part des gens dont la compagnie est plus grande que la tienne. Au milieu d’une grande famille, tu es mainstream. Dans une petite famille, ou entre deux, tu es niche.</P>
        <P>Pourquoi pas un angle fixe ? Parce qu’avec peu de monde, la prudence <M t="\lambda" /> retient tous les vecteurs, et tout le monde se ressemble. Une part des paires reste juste à toutes les tailles. On te compare à {exact(TASTES.CROWD)} personnes tirées au sort plutôt qu’à tout le monde : la part est la même à environ un point près, et le coût ne grandit pas avec la foule.</P>
        <Aside title="Niche ne veut pas dire mieux">
          La ligne dit combien de personnes sont près de toi, pas ce que valent tes goûts. Elle dépend aussi de qui utilise l’appli : un goût rare ici peut être courant ailleurs.
        </Aside>
      </Section>

      <Section id="limits">
        <P><strong>Certains voisins.</strong> Une carte plate ne peut pas garder tout le monde à sa place : quelqu’un de proche de deux groupes éloignés est dessiné dans l’un d’eux. Le pourcentage d’un profil est plus exact sur deux personnes que l’écart entre leurs points. Il peut aussi être bas pour un voisin avec qui tu partages peu de musique : la carte a vu le reste.</P>
        <P><strong>Les groupes éloignés.</strong> Sur la carte, seuls les voisins veulent dire quelque chose. Qu’un groupe soit en haut ou en bas, et la distance entre deux groupes, ça ne dit rien.</P>
        <P><strong>Les petites foules.</strong> Sous {TASTES.MIN_PEOPLE} personnes, la carte reste fermée, car il n’y a rien à apprendre. Avec {TASTES.MIN_PEOPLE}, l’ordre de mainstream à niche s’accorde à 68 % avec le vrai pour les personnes qui ont classé trois albums, et à 77 à 85 % à partir de 1 000 personnes. Avec moins d’albums, l’appli parle d’une première estimation.</P>
        <P><strong>Des personnes inventées.</strong> Toutes ces mesures viennent de foules simulées, dont les familles sont mieux rangées que les vraies. C’est l’ordre entre les méthodes qu’il faut retenir.</P>
        <P><strong>Ce qui est privé.</strong> Tout le monde compte, les profils fermés aussi, pour que la carte soit juste. Mais un point ne donne un nom que si ce profil t’est ouvert, et seuls les amis ont leur photo. Les classements cachés sont laissés de côté. Les artistes écrits sur la carte demandent au moins dix personnes chacun, pour qu’un nom ne désigne jamais quelqu’un.</P>
      </Section>

      <Section id="references">
        <References list={TASTES_REFERENCES} />
      </Section>
    </Article>
  );
}
