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
import { MATHS, tex } from "@/components/how-it-works-formulas";
import { MATHS_REFERENCES } from "@/components/how-it-works-references";
import { Formula, M } from "@/components/tex";
import { decimal } from "@choosy/shared/format";
import { AS_GOOD_AS_ALWAYS } from "@choosy/shared/ranking";
import { RULES } from "@choosy/shared/rules";

const SECTIONS = [
  ["model", "Un nombre caché pour chaque titre"],
  ["answers", "Lire une réponse"],
  ["information", "Ce qu’un duel apprend"],
  ["elo", "De l’Elo à un ajustement"],
  ["prior", "Avant le premier duel"],
  ["algorithm", "Trouver les scores"],
  ["simulation", "Regarde-le apprendre"],
  ["doubt", "Marges et égalités"],
  ["matchmaking", "Choisir le prochain duel"],
  ["time", "Quand les goûts changent"],
  ["standout", "Le préféré est-il vraiment à part ?"],
  ["groups", "Classer entre amis"],
  ["everyone", "Ce que tout le monde en pense"],
  ["compatibility", "La compatibilité"],
  ["final", "La finale"],
  ["tests", "Comment on a testé"],
  ["references", "Références"],
] as const;

/** "The maths" in French, paragraph by paragraph as in `how-it-works-maths.tsx`: a change there changes this one too. */
export default function HowItWorksMathsFrench() {
  return (
    <Article
      title="Les maths"
      intro="Les modèles derrière chaque chiffre de l’appli, avec leurs formules, pourquoi ils ont été choisis, et ce qu’ils ne savent pas faire. Être un peu à l’aise avec les probabilités aide. Les figures se lisent sans les formules."
      sections={SECTIONS}
    >
      <Section id="model">
        <P>Personne ne peut dire si un titre mérite 14 ou 15 sur 20. Mais n’importe qui peut dire lequel de deux titres il préfère. Tout le système repose là-dessus : transformer cette deuxième sorte de réponse en cette première sorte de nombre.</P>
        <P>Suppose que chaque titre <M t="i" /> a un score caché <M t="r_i" /> : à quel point tu l’aimes. Devant deux titres, tu ne lis pas ces scores. Tu ressens l’écart entre eux, brouillé par le moment, l’humeur, le passage que tu viens d’entendre :</P>
        <Formula t={MATHS.felt} />
        <P>Tu préfères <M t="i" /> quand <M t="u > 0" />. La loi logistique du bruit donne cette chance par une formule exacte, avec <M t="\sigma(x) = 1/(1+e^{-x})" /> :</P>
        <Formula t={MATHS.chanceToWin} />
        <GapFeltFigure />
        <P>C’est le modèle de Bradley et Terry (1952), et aussi le résultat attendu dans le classement Elo des échecs. Les deux diffèrent par ce qu’ils en font, comme on va le voir. Le 400 est une convention héritée des échecs : 400 points d’avance, c’est dix victoires pour une défaite. Le départ à {RULES.START_RATING} en est une aussi, puisque seuls les écarts ont un sens : ajoute 100 à tous les scores et aucune prédiction ne change.</P>
        <Aside title="Pourquoi un seul nombre suffit">
          Le modèle dit que les goûts sont cohérents en moyenne : si tu préfères en général A à B et B à C, tu préfères A à C encore plus souvent. Dans la vraie vie, on tourne parfois en rond. Le bruit <M t="\varepsilon" /> absorbe ça, tant que c’est une hésitation et pas une règle.
        </Aside>
      </Section>

      <Section id="answers">
        <P>Un duel a plus de deux issues. Chaque réponse dit dans quel intervalle est tombé l’écart ressenti <M t="u" />. « Bien mieux » dit qu’il a dépassé un seuil <M t="\tau" /> ; « impossible de choisir », qu’il est resté dans une marge <M t="m" />.</P>
        <Table
          head={["Réponse", "Écart ressenti"]}
          rows={[
            ["Bien mieux", <M key="a" t="u > \tau" />],
            ["Mieux", <M key="b" t="m < u < \tau" />],
            ["Impossible de choisir", <M key="c" t="-m < u < m" />],
            ["L’autre est mieux", "le miroir des deux premières"],
          ]}
        />
        <P>Pour une réponse entre <M t="a" /> et <M t="b" />, avec <M t="d = r_i - r_j" /> :</P>
        <Formula t={MATHS.chanceBetween} />
        <AnswersFigure />
        <P>C’est un modèle à réponses ordonnées, proche de ceux de Tutz (1986) et d’Agresti (1992), avec les égalités de Rao et Kupper (1967). Une seule formule lit toutes les réponses. On peut la voir comme un duel contre deux adversaires : un titre qui est « mieux » a battu l’autre, et perdu contre un jumeau de l’autre au score plus haut de <M t="\tau" /> points. Mieux, mais pas à ce point.</P>
        <H3>Ton « bien mieux » n’est pas le mien</H3>
        <P>Compter « bien mieux » comme deux victoires serait simple, et faux : dans nos simulations, ça marche moins bien que de lire ce qu’il veut dire, car ça déplace le score sans savoir de combien. Alors <M t="\tau" /> s’apprend pour chaque personne, en même temps que les scores. Il part d’environ {RULES.STRONG_GAP} points, avec l’esprit très ouvert :</P>
        <Formula t={MATHS.threshold} />
        <P>Après 50 réponses, des personnes simulées dont les vrais seuils sont 150, 400 et 900 points sont lues à 187, 439 et 929. Quelqu’un qui dit « bien mieux » à chaque fois obtient un seuil proche de zéro, et son « bien mieux » vaut alors une victoire ordinaire. C’est pour ça que l’appli ne le rationne pas.</P>
        <P>La marge des égalités vient de la fréquence à laquelle tu en donnes. Entre deux titres égaux, le modèle donne <M t="P(\text{draw}) = \tanh(\beta m / 2)" />. Les duels sont presque équilibrés, puisqu’ils sont choisis pour ça ; donc, avec une part <M t="q" /> d’égalités :</P>
        <Formula t={MATHS.drawMargin} />
        <P>Les {RULES.DRAW_WEIGHT} réponses imaginaires évitent qu’une égalité au début passe pour une habitude, et <M t="m" /> ne dépasse jamais <M t="\tau/2" />.</P>
        <H3>Encore les deux mêmes titres</H3>
        <P>Sur un album court, des paires reviennent. Si tu hésites, chaque réponse est un nouvel indice. Si tu réponds toujours la même chose, la deuxième ne dit rien que la première n’avait dit. Alors les <M t="k" /> duels d’une paire pèsent ensemble</P>
        <Formula t={MATHS.repeated} />
        <P>duels : tous quand <M t="\rho = 0" />, un seul quand <M t="\rho = 1" />. Ton <M t="\rho" /> s’apprend. Avec <M t="p" /> la chance du favori, deux réponses à une paire concordent par hasard avec une chance <M t="p^2 + (1-p)^2" /> ; concorder plus souvent que ça, c’est se répéter. Il part de {decimal(RULES.REPEAT)}, une supposition qui vaut {RULES.REPEAT_WEIGHT} répétitions.</P>
        <P>Pour des personnes simulées qui ne changent jamais de réponse, sur 12 titres et après 20 duels par titre, les marges contiennent alors 94 % des vrais scores, au lieu de 73 %. Celles qui hésitent n’y perdent presque rien.</P>
      </Section>

      <Section id="information">
        <P>Qu’est-ce qu’une réponse apprend sur un écart ? L’information de Fisher le mesure : plus les chances changent vite avec l’écart, plus la réponse en dit. Avec seulement un gagnant, et <M t="p" /> la chance du favori :</P>
        <Formula t={MATHS.information} />
        <P>Elle est la plus grande quand <M t="p = \tfrac12" />. Un duel dont on connaît le résultat d’avance n’apprend rien, et c’est pour ça que l’appli en cherche des serrés. « Bien mieux » change la donne : « est-ce qu’il gagne ? » était évident, « est-ce qu’il gagne de beaucoup ? » ne l’est pas.</P>
        <InformationFigure />
        <P>Sur un duel équilibré, le gain est petit, et ne peut pas être grand : même un curseur qui donnerait l’écart ressenti exact n’apporterait que 33 % de plus qu’un simple gagnant. À 400 points, « bien mieux » rend un duel plus de trois fois plus instructif. Ces duels-là sont ceux du début, quand on ne sait encore rien, et c’est là qu’un classement a besoin d’aide.</P>
        <H3>Le mur que personne ne passe</H3>
        <P>La borne de Cramér et Rao transforme l’information en limite. Après <M t="n" /> duels équilibrés avec un gagnant, contre des adversaires dont on connaît le score, aucune méthode sans biais ne peut faire mieux que :</P>
        <Formula t={MATHS.bestError} />
        <Table head={["Duels par titre", "5", "10", "20", "40"]} rows={[["Plus petite erreur", "155", "110", "78", "55"]]} />
        <P>Être deux fois plus précis coûte quatre fois plus de duels. Deux titres à 10 points d’écart ne peuvent être départagés en un temps raisonnable par personne, même avec l’algorithme le plus malin. Ce qu’on suppose avant le premier duel et « bien mieux » aident à passer sous ces chiffres, pas à échapper à la racine carrée.</P>
        <P>Une autre façon de le voir : 50 titres peuvent se ranger de <M t="50!" /> façons, donc trouver la bonne demande <M t="\log_2 50! \approx 214" /> bits. Un duel apporte un bit au plus. Il faudrait quand même 4,3 duels par titre à quelqu’un qui n’hésite jamais.</P>
      </Section>

      <Section id="elo">
        <P>Les premières versions de Choosy utilisaient l’Elo des échecs. Après chaque duel, avec <M t="p" /> la chance qu’on donnait au gagnant :</P>
        <Formula t={MATHS.elo} />
        <P>Une surprise déplace beaucoup les scores, un résultat attendu à peine. Cette règle est plus qu’une recette : la pente de la log-vraisemblance du duel est</P>
        <Formula t={MATHS.eloSlope} />
        <P>L’Elo fait donc <em>un pas vers le haut</em>, de longueur fixe, sur la vraisemblance du dernier duel seulement, puis l’oublie. C’est parfait pour les échecs, où les joueurs changent et où les tournois ne finissent jamais. Pour une personne qui range un album en cinquante réponses, il a deux défauts.</P>
        <P><strong>Il écrase.</strong> Les scores s’éloignent lentement du départ. Après <M t="n" /> duels équilibrés, avec <M t="K = 32" />, ils ont fait environ <M t="1 - e^{-n/22}" /> du chemin : 37 % après dix duels.</P>
        <P><strong>Il ne se stabilise jamais.</strong> Même quand tous les scores sont justes, chaque duel les déplace encore. Le bruit qui reste a un écart type de</P>
        <Formula t={MATHS.eloNoise} />
        <P>quel que soit le nombre de duels. Un <M t="K" /> plus petit calme le bruit et ralentit d’autant le début. Aucune constante ne donne les deux.</P>
        <P>Choosy grimpe maintenant jusqu’en haut au lieu de faire un seul pas. Il garde tous les duels, et cherche les scores qui rendent <em>toutes</em> les réponses ensemble les plus probables. Une victoire contre un titre au score bas à ce moment-là, qui s’est révélé plus tard être un préféré, vaut alors ce qu’elle doit valoir. Et l’ordre des duels n’a plus d’importance.</P>
        <Table
          caption="50 titres, goûts tranchés avec un étalement de 520 points, 20 duels par titre, 100 classements simulés ou plus"
          head={["Lecture", "Paires dans l’ordre", "Erreur typique"]}
          rows={[
            ["Elo, K = 32", "92,5 %", "415"],
            ["Ajustement sur tous les duels", "94,5 %", "174"],
            ["Le même, avec « bien mieux »", "95,6 %", "104"],
          ]}
        />
        <LearningFigure />
        <P>La leçon de ce tableau nous a surpris : <em>l’ordre est facile, l’échelle est difficile</em>. Toutes les méthodes sérieuses trouvent presque le même ordre. Là où elles ne sont pas d’accord, c’est sur l’ampleur d’une préférence.</P>
      </Section>

      <Section id="prior">
        <P>Un titre qui a gagné son seul duel serait, d’après la vraisemblance seule, infiniment bon. Il faut supposer quelque chose avant les réponses. Ici : un titre est sans doute ordinaire, et parfois loin de l’être.</P>
        <P>Avec <M t={tex`\mu_i = r_i - ${RULES.START_RATING}`} />, l’appli maximise la vraisemblance des réponses multipliée par cette supposition :</P>
        <Formula t={MATHS.fit} />
        <P>La deuxième somme est une loi de Student à {RULES.TAIL_DEGREES} degrés de liberté. Une loi normale serait le choix habituel, et c’est le mauvais ici : elle retient un titre en proportion de son avance, donc elle rabote celui qui se détache vraiment. La queue de Student est plus lourde. Elle retient les titres ordinaires, et laisse filer l’exceptionnel.</P>
        <HoldFigure />
        <P>Dans des listes simulées de 50 titres dont un loin devant, après 10 duels par titre avec « bien mieux », la loi normale retrouve 62 % de sa vraie avance, et la loi de Student 87 %. Le prix est de quelques points d’erreur sur les listes ordinaires. Un préféré qui ne se détache pas est une erreur visible ; quelques points, non.</P>
        <H3>L’étalement s’apprend aussi</H3>
        <P>L’étalement <M t="s" /> dit à quel point tes titres sont différents pour toi. Il compte plus qu’on ne croit, car les duels serrés n’en disent presque rien. Multiplie tous les écarts par un facteur : ce qu’un duel dit de ce facteur est proportionnel à <M t="d^2\,p(1-p)" />, qui vaut zéro entre deux titres égaux. Au début, l’échelle des scores vient de ce qu’on a supposé, pas des réponses.</P>
        <P>Il est donc estimé avec les scores, à chaque passage :</P>
        <Formula t={MATHS.spread} />
        <P>C’est une étape d’espérance-maximisation. Les poids <M t="w_i" /> sont ceux de la loi de Student : un titre loin des autres compte moins dans l’étalement, donc un seul préféré ne fait pas paraître tout l’album contrasté. Le doute <M t="\sigma_i^2" /> est là parce qu’un score qui n’est pas encore stable a l’air plus proche du milieu qu’il ne l’est. Et {RULES.SPREAD_WEIGHT} titres imaginaires retiennent le résultat près de {RULES.SPREAD} points tant qu’il y a peu à apprendre.</P>
      </Section>

      <Section id="algorithm">
        <P>Aucune formule ne donne le maximum d’un coup. L’appli grimpe vers lui un titre à la fois, les autres restant où ils sont. Pour le titre <M t="i" />, chacun de ses duels donne une pente et une courbure. Avec <M t="A = \sigma(\beta(d-a))" /> et <M t="B = \sigma(\beta(d-b))" /> :</P>
        <Formula t={MATHS.slope} />
        <P>Pour une simple victoire, <M t="a = 0" /> et <M t="b = \infty" />, donc <M t="g = \beta(1-p)" /> : la correction de l’Elo, encore. Le titre fait alors un pas de Newton, où <M t="h_i = w_i / s^2" /> est la force avec laquelle la supposition le retient :</P>
        <Formula t={MATHS.step} />
        <P>Un pas ne dépasse jamais <M t="1/\beta \approx 174" /> points, pour que la montée ne puisse pas aller trop loin. Un passage sur les titres, puis un pas pour l’étalement et un pour <M t="\tau" /> ; {RULES.FULL_SWEEPS} passages font un réajustement. Il part des scores déjà là, donc il n’a qu’un petit bout de chemin à faire.</P>
        <ClimbFigure />
        <H3>Entre deux réajustements</H3>
        <P>Tout réajuster à chaque réponse serait du gâchis. Quand tu classes de ton côté, une réponse ne déplace d’abord que ses deux titres, en {RULES.PAIR_SWEEPS} pas chacun, d’après leurs propres duels. Tout est réajusté une fois par tour, c’est-à-dire un duel par titre en moyenne. Le résultat est le même à quelques points près.</P>
        <P>Une exception aux maths, exprès : le titre que tu viens de préférer ne descend jamais à ce moment-là, et l’autre ne monte jamais. Le calcul peut le demander, par exemple quand « mieux » arrive là où on attendait « bien mieux ». Il a raison, mais ça ressemble à une erreur. Cette partie attend le prochain réajustement.</P>
      </Section>

      <Section id="simulation">
        <P>Voici le vrai algorithme, au travail dans ton navigateur. Il ne connaît pas les goûts de cette personne simulée. Toi, si : ils sont sur l’axe horizontal. Ajoute des duels et regarde les points rejoindre la diagonale, puis compare avec l’Elo des échecs sur les mêmes réponses.</P>
        <ListenerFigure />
        <P>L’Elo met les titres presque dans le bon ordre, mais aplatis : ses points suivent une pente plus douce que la diagonale. C’est l’écrasement. Avec beaucoup de duels, il se déploie, et continue de trembler.</P>
      </Section>

      <Section id="doubt">
        <P>Le <M t="\sigma_i" /> ci-dessus est le doute sur un score, la largeur du sommet qu’on a grimpé : un sommet pointu laisse peu de place à d’autres valeurs. La marge affichée dans l’appli est <M t="\pm 2\sigma_i" />, qui contiendrait le vrai score 95 fois sur 100 si le modèle était parfait.</P>
        <P>Deux titres sont départagés quand leur écart dépasse deux fois son propre doute :</P>
        <Formula t={MATHS.toldApart} />
        <P>Sur des listes simulées de 50 titres, 36 à 60 % des paires sont départagées après 10 duels par titre, et 98 à 99,9 % d’entre elles sont dans le bon ordre. « Celui-ci est au-dessus de celui-là » est bien plus sûr à dire que « de tant de points », sans jamais être certain : sur un album court, après 5 duels par titre, environ une sur vingt est fausse quand tu aimes les titres presque autant.</P>
        <P>Ne pas être sûr n’est pas une égalité. Juste sous cette limite, le premier titre est vraiment au-dessus de l’autre environ 98 fois sur 100. Des titres ne sont à égalité pour l’instant que quand leur ordre se joue à pile ou face, juste 52 fois sur 100 au mieux. Leur écart est alors inférieur à un vingtième de son propre doute :</P>
        <Formula t={MATHS.tied} />
        <TiesFigure />
        <P>Être à égalité n’est pas transitif : A peut être à égalité avec B, et B avec C, alors que A est au-dessus de C. Relier les voisins mettrait toute la liste à égalité. Les titres les plus proches sont donc réunis d’abord, puis les groupes qu’ils forment, tant que <em>tous</em> les titres d’un groupe sont à égalité entre eux. Tout est à égalité avant les premiers duels, et presque rien après quelques-uns. Une liste de cent titres prend plus de temps : ses scores sont plus serrés.</P>
        <Aside title="Ce que la marge ne dit pas">
          Ce n’est pas une garantie. Avec des goûts tranchés, l’étalement est d’abord sous-estimé, et les marges avec lui : dans nos simulations, elles contiennent 51 % des vrais scores après 2 duels par titre, 74 % après 10, 82 % après 20. Avec des goûts plus proches, elles en contiennent 92 à 94 % dès le début. L’ordre est fiable bien avant la taille des écarts.
        </Aside>
      </Section>

      <Section id="matchmaking">
        <P>Quel duel ensuite ? Le premier titre est celui qui a le moins joué, sachant que les meilleurs ({RULES.FAVOURITE_SHARE * 100} %) ont droit à {decimal(RULES.FAVOURITE_BOOST)} fois plus de duels. Le deuxième est le plus proche, avec un prix sur les paires qui se sont déjà rencontrées :</P>
        <Formula t={MATHS.nextDuel} />
        <NextDuelFigure />
        <P>où <M t="n_i" /> compte les duels d’un titre et <M t="k_{ij}" /> les rencontres passées d’une paire. Ça peut sembler grossier à côté de ce que propose la théorie de l’information : calculer, pour chaque paire possible, ce que sa réponse devrait apprendre, et demander la meilleure. On a essayé.</P>
        <Table
          caption="Paires dans le bon ordre, 50 titres avec des goûts proches, seulement un gagnant, 200 classements simulés. Les différences de moins de 0,6 ne veulent rien dire."
          head={["Choix des duels", "2 duels par titre", "10 duels par titre"]}
          rows={[
            ["Le moins joué, le score le plus proche", "68,0 %", "82,2 %"],
            ["La paire la plus instructive", "67,6 %", "82,2 %"],
            ["Échantillonnage de Thompson", "67,8 %", "81,5 %"],
            ["Paires au hasard", "67,0 %", "80,9 %"],
            ["Tri fusion, répété", "67,7 %", "81,0 %"],
            ["Tri rapide, répété", "62,3 %", "79,8 %"],
          ]}
        />
        <P>Tous les choix raisonnables se valent, et même les paires au hasard ne sont pas loin. La façon de lire les réponses compte plus que les questions posées. La règle simple a un autre mérite : la paire la plus instructive est presque toujours faite de scores proches, donc un titre seul en tête arrête de jouer, juste quand on veut savoir combien il a d’avance. Partir du titre qui a le moins joué rend ça impossible.</P>
        <H3>Pourquoi ne pas trier, comme les ordinateurs ?</H3>
        <P>Les algorithmes de tri demandent très peu de comparaisons, et croient chaque réponse pour de bon. Avec quelqu’un qui hésite, une erreur à la première comparaison envoie un titre dans la mauvaise moitié de la liste, et rien ne l’en ramène. L’insertion par dichotomie, presque parfaite pour une personne qui ne se trompe jamais, reste autour de 75 % de paires dans l’ordre avec une vraie personne dont les goûts sont proches.</P>
        <H3>À quoi servent les surprises</H3>
        <P>Un duel sur {1 / RULES.SURPRISE_CHANCE} est tiré au hasard. Il est là pour le plaisir de ne pas deviner la suite, et coûte environ un point d’ordre au tout début. Il le rend plus tard : les paires au hasard sont souvent éloignées, et ce sont les duels éloignés qui mesurent l’échelle.</P>
      </Section>

      <Section id="time">
        <P>Tous les duels comptent autant, quel que soit leur ordre. Mais dans trois ans, tu n’auras plus les goûts d’aujourd’hui. Le remède habituel est de laisser s’effacer les vieilles réponses. Dans nos simulations, c’est le mauvais : il reste moins de duels utiles, donc les scores se resserrent vers le milieu même quand rien n’a changé.</P>
        <P>Choosy fonctionne plutôt par périodes d’un an. Quand l’une se termine, les scores trouvés deviennent les nouveaux points de départ, chacun avec son propre doute. Ce doute grandit ensuite avec les mois <M t="t" />, jusqu’à celui d’un titre qui n’a jamais joué :</P>
        <Formula t={MATHS.drift} />
        <DriftFigure />
        <P>C’est une marche aléatoire : chaque mois ajoute une dérive indépendante de {RULES.DRIFT} points, et les variances s’additionnent. Le système Glicko des échecs a la même idée pour les joueurs qui arrêtent de jouer. Ce qui était sûr le devient moins, et les nouvelles réponses pèsent plus, sans rien jeter.</P>
        <P>Dans un retour simulé après un an d’absence, avec certains goûts qui ont sauté de 300 points, l’erreur sur ces titres après six mois de jeu léger est de 208 points, contre 273 pour un ajustement sur toute l’histoire. Les {RULES.DRIFT} points sont une hypothèse : seules de vraies personnes, sur des années, peuvent dire à quelle vitesse les goûts changent.</P>
      </Section>

      <Section id="standout">
        <P>Le premier d’une liste est toujours devant : il en faut bien un. La question est de savoir s’il est <em>plus</em> devant que le hasard ne l’explique. Et le hasard dépend du nombre de titres : le meilleur de 12 titres ordinaires est en moyenne 1,6 écart type au-dessus de la moyenne, le meilleur de 100 l’est de 2,5. « Deux écarts types au-dessus de la moyenne » signalerait presque toutes les longues playlists.</P>
        <P>Le test est celui de Grubbs (1969) pour les valeurs aberrantes. Mets le premier titre de côté, et prends la moyenne <M t="m" /> et la variance <M t="v" /> des <M t="n - 1" /> autres, pour qu’il ne puisse pas cacher sa propre avance. Puis :</P>
        <Formula t={MATHS.rarity} />
        <P><M t="T_{n-2}" /> suit une loi de Student, car l’étalement est lui-même estimé sur peu de titres. <M t="\sigma_1" /> rend moins surprenante une avance qui n’est pas établie. Et la puissance <M t="n" /> est le cœur du test : le premier est le meilleur de <M t="n" /> tirages, pas un titre choisi à l’avance.</P>
        <RarityFigure />
        <P>La page annonce un préféré quand la rareté est sous {RULES.STANDOUT_BELOW * 100} %, et le dit comme « seulement un album sur tant ». Le test est strict : avec 11 autres titres pour juger de l’étalement, une avance doit être très grande pour ne plus faire de doute.</P>
      </Section>

      <Section id="groups">
        <P>Plusieurs amis classent la même musique, chacun de son côté. Si chaque duel comptait autant, la personne qui joue le plus déciderait. Si on faisait la moyenne des scores de chacun, quelqu’un avec trois duels pèserait autant que quelqu’un avec deux cents. La réponse est un modèle à deux niveaux. Pour la personne <M t="u" /> et le titre <M t="i" /> :</P>
        <Formula t={MATHS.friends} />
        <P><M t="g_i" /> est ce que le groupe partage, <M t="\delta_{ui}" /> ce que cette personne pense à part. Tous les <M t="g" /> et les <M t="\delta" /> sont ajustés en même temps sur les duels de tout le monde, et le classement « Amis » montre la moyenne des scores personnels.</P>
        <P>Qu’est-ce que les duels d’une personne apportent à <M t="g_i" /> ? Si leurs courbures s’additionnent en <M t="c" />, ils pèsent, une fois ses propres goûts pris en compte :</P>
        <Formula t={MATHS.voice} />
        <P>Il y a un plafond. Une poignée de duels compte presque entièrement. Des centaines rendent ton propre score précis, mais ne disent rien de plus sur ce que pensent les autres.</P>
        <VoicesFigure />
        <P>La distance <M t="s_p" /> s’apprend comme l’étalement, en partant de {RULES.PERSONAL_SPREAD} points retenus par {RULES.PERSONAL_WEIGHT} avis imaginaires. Un groupe qui est d’accord met tous ses duels en commun ; un groupe divisé se rapproche d’une voix par personne.</P>
      </Section>

      <Section id="everyone">
        <P>Le classement commun d’un album part de classements que chaque personne a faits de son côté, certains précis, d’autres à peine commencés. La médecine a le même problème quand elle combine des essais cliniques de tailles inégales, et le résout avec une méta-analyse à effets aléatoires (DerSimonian et Laird, 1986). Le score que la personne <M t="u" /> donne au titre <M t="i" /> se lit ainsi :</P>
        <Formula t={MATHS.everyone} />
        <P>Le goût commun <M t="g_i" /> ; le niveau <M t="a_u" /> de la personne, qui ne veut rien dire et reste libre ; ce qu’elle pense vraiment à part ; et l’erreur que laissent ses duels. (Ce <M t="\tau" /> est un étalement entre les personnes, pas le seuil de « bien mieux ».)</P>
        <H3>Retirer la prudence</H3>
        <P>Un score personnel est retenu près de {RULES.START_RATING} jusqu’à ce que les duels disent autre chose. Faire la moyenne de cent scores prudents donnerait cent fois la même prudence, et un album plat. Mais on connaît cette retenue <M t="h" />, donc on peut l’enlever, pour trouver ce que les duels disent à eux seuls :</P>
        <Formula t={MATHS.withoutCaution} />
        <CautionFigure />
        <P>Chaque avis pèse alors selon sa précision, avec le même plafond qu’entre amis :</P>
        <Formula t={MATHS.consensus} />
        <P>Les niveaux, les scores communs, <M t="\tau" /> et l’étalement de l’album dépendent les uns des autres : ils sont donc mis à jour à tour de rôle, 30 fois.</P>
        <H3>Des scores à la popularité</H3>
        <P>Le résultat est la chance qu’une personne prise au hasard préfère ce titre à un autre de l’album. Les gens sont différents, et deux personnes qui ont les mêmes scores communs en tête peuvent quand même ne pas être d’accord, ce qui rapproche toutes les chances de 50 %. La moyenne d’une courbe logistique sur une loi normale n’a pas de formule exacte, mais une très bonne approximation (MacKay, 1992) :</P>
        <Formula t={MATHS.score} />
        <P>Rien ne remplace les gens. Avec cinq personnes, les résultats simulés se trompent encore de 8 à 10 points de pourcentage ; avec cent, de 2 à 3. Et il y a une chose que ce résultat ne peut pas dire : un titre que tout le monde trouve moyen et un titre que la moitié des gens adorent et que l’autre moitié déteste finissent tous les deux près de 50 %.</P>
        <P>L’appli l’affiche sur dix. Lu tel quel, presque rien n’atteindrait jamais 10 : il y a toujours quelqu’un pour préférer un autre titre. Alors être préféré {AS_GOOD_AS_ALWAYS * 100} % du temps compte comme toujours, {Math.round((1 - AS_GOOD_AS_ALWAYS) * 100)} % comme jamais, et les valeurs sont réparties également entre les deux :</P>
        <Formula t={MATHS.popularity} />
        <H3>Un préféré, ou plusieurs</H3>
        <P>Un album peut avoir deux ou trois titres loin au-dessus du reste. Le test du <a href="#standout">préféré qui se détache</a> les raterait : chacun élargit l’étalement par lequel on juge l’autre.</P>
        <FavouritesFigure />
        <P>Le test est donc répété, dans l’esprit de Rosner (1983) : le premier titre contre tous les autres, le deuxième sans le premier, le troisième sans les deux premiers. Avec <M t="p_k" /> la rareté de l’avance du titre <M t="k" /> sur ceux d’en dessous :</P>
        <Formula t={MATHS.favourites} />
        <P>Les <M t="K" /> premiers titres sont les préférés de tout le monde. Un <M t="k" /> dont le titre n’est pas départagé du suivant n’est pas retenu. Sur des albums simulés de 11 à 18 titres aux scores précis, quand un, deux ou trois titres ont 400 points d’avance, on trouve le bon nombre environ neuf fois sur dix. En contrepartie, environ un album ordinaire sur cinq reçoit un préféré qu’il n’a pas vraiment.</P>
      </Section>

      <Section id="compatibility">
        <P>Les scores de deux personnes ne se comparent pas directement : quelqu’un qui dit « bien mieux » toute la journée n’a pas des sentiments plus forts. Les places non plus : entre la 4e et la 8e, il n’y a parfois rien, parfois un gouffre. Chaque avis est donc mesuré à l’intérieur de son propre classement, sur les titres que les deux ont classés :</P>
        <Formula t={MATHS.opinion} />
        <P>+1 est un titre que tu adores clairement, 0 un titre ordinaire, −1 un titre que tu laisses derrière. Les doutes font partie de l’étalement : un album à peine classé a des scores encore serrés, et aurait sinon l’air plein d’avis tranchés.</P>
        <P>Avec <M t="z" /> pour toi et <M t="z'" /> pour l’autre personne, sur tous les albums et playlists <M t="R" /> en commun :</P>
        <Formula t={MATHS.correlation} />
        <P>Le numérateur grandit quand vous adorez tous les deux, ou laissez tous les deux, les mêmes titres. <M t="V_R" /> est la part de tes goûts que les duels ont déjà montrée, de 0 à 1. Diviser par elle corrige un biais connu : le bruit de deux mesures les fait toujours paraître moins corrélées qu’elles ne le sont. Les {RULES.PRIOR_TRACKS} du dénominateur sont des titres imaginaires sur lesquels vous n’avez rien en commun, pour que quelques coïncidences ne fassent pas des âmes sœurs.</P>
        <P>Une corrélation ne parle pas à grand monde. Un théorème de Sheppard (1899) la transforme en chance : pour deux goûts de loi normale avec une corrélation <M t="\rho" />, la probabilité de mettre deux titres dans le même ordre est</P>
        <Formula t={MATHS.compatibility} />
        <CompatibilityFigure />
        <Table head={["Corrélation", "−0,5", "0", "0,3", "0,5", "0,8", "1"]} rows={[["Compatibilité", "33 %", "50 %", "60 %", "67 %", "80 %", "100 %"]]} />
        <P>C’est pour ça que 70 %, c’est déjà beaucoup. Avec un seul album en commun, le chiffre est encore à environ 10 points de la vérité, et l’appli l’appelle une première estimation jusqu’à ce que les poids <M t="W_R" /> atteignent {RULES.SURE_FROM} au total.</P>
        <P>Les titres montrés sont ceux dont on est <em>sûr</em> de quelque chose. Avec <M t="e" /> le doute sur <M t="z" />, les deux adorent un titre quand <M t={tex`\min(z - e,\; z' - e') \ge ${RULES.CLEAR}`} />. Il vous divise quand il est au-dessus de 0 pour l’un, en dessous pour l’autre, et que <M t={tex`|z - z'| - \sqrt{e^2 + e'^2} \ge ${RULES.CLEAR_GAP}`} />.</P>
      </Section>

      <Section id="final">
        <P>Aucun duel ne relie deux de tes albums. Tu pourrais ajouter 300 points à tous les titres de l’un d’eux sans contredire une seule réponse. Rien ne dit donc lequel de deux préférés tu préfères, et aucune quantité de données à l’intérieur des albums ne le dira jamais. Seuls de nouveaux duels entre eux le peuvent : c’est la finale.</P>
        <P>Qui la joue ? Les titres qui se détachent le plus, d’après le même test que plus haut, avec deux changements. Les doutes sur les autres titres élargissent l’étalement, et la puissance est une racine carrée :</P>
        <Formula t={MATHS.finalChance} />
        <SeatsFigure />
        <P>Avec une puissance de 1, le premier d’une liste de 100 passe presque toujours avant le premier d’une liste de 12, et les longues playlists prennent la moitié des places. Avec <M t="n" />, les deux sont aussi courants, et être premier parmi cent ne rapporte rien. La racine carrée est entre les deux. C’est un choix plus qu’un théorème, et les simulations le soutiennent : avec dix listes, elle laisse entrer 59 % des cinq vrais premiers, contre 53 % avec <M t="n" /> et 60 % avec 1, tout en puisant dans plus de listes que ce dernier.</P>
        <P>Les {RULES.FINALISTS} plus petites chances entrent, {RULES.FINALISTS_PER_RANKING} par classement au plus. Les scores de la finale viennent du même ajustement, sur ses propres duels seulement. Un finaliste garde sa place sauf si un nouveau venu se détache nettement plus : sa chance est multipliée par {decimal(RULES.FINALIST_ADVANTAGE)}, pour que de petits mouvements n’amènent pas des adversaires tous les jours.</P>
        <P>{RULES.FINAL_DUELS} duels chacun en font 24 en tout, et trouvent environ 77 % des cinq meilleurs parmi les finalistes. Deux fois plus en trouveraient 84 %.</P>
      </Section>

      <Section id="tests">
        <P>Les vrais goûts de personne ne sont écrits nulle part, donc un classement fait par une personne ne peut jamais être vérifié. Un classement simulé, si. On a tiré des scores cachés, fait répondre une personne simulée avec le bruit du modèle, et comparé ce que chaque méthode trouvait à la vérité, sur des dizaines à des centaines de classements à chaque fois. Les chiffres de cette page viennent de là.</P>
        <P>Les personnes simulées n’étaient pas toutes bien sages : certaines deux fois plus hésitantes, certaines qui répondent au hasard une fois sur dix, certaines généreuses en « bien mieux », certaines qui le disent à chaque fois. Une méthode n’a été gardée que si aucune autre ne la battait de plus que le bruit sur les premières réponses, puis pour la précision de ses scores.</P>
        <Table
          caption="Tout le système tel qu’il tourne dans l’appli, 50 titres, 100 classements simulés. Les goûts proches ont un étalement de 195 points, les goûts tranchés de 520."
          head={["Duels par titre", "Goûts proches : dans l’ordre", "Erreur", "Tranchés : dans l’ordre", "Erreur"]}
          rows={[
            ["2", "70,2 %", "160", "78,1 %", "424"],
            ["10", "84,0 %", "100", "92,9 %", "155"],
            ["20", "88,3 %", "74", "95,3 %", "98"],
          ]}
        />
        <ResultsFigure />
        <H3>Ce qu’on ne sait pas encore</H3>
        <P>Ces personnes répondent comme le modèle le suppose. Les comparaisons entre méthodes sont solides ; les pourcentages eux-mêmes le sont moins pour une vraie personne. L’humeur, la fatigue et l’influence du titre entendu en premier n’y sont pas. La vitesse à laquelle les goûts changent est une supposition. Et quand un classement arrête de s’améliorer, la limite n’est souvent pas l’algorithme : c’est toi, qui hésites entre deux titres que tu adores. C’est permis.</P>
      </Section>

      <Section id="references">
        <References list={MATHS_REFERENCES} />
      </Section>
    </Article>
  );
}
