import type { French } from "../i18n";

/** The figures of the maths and of the tastes, on the site. Their articles are written whole in French, `frontend/src/pages/how-it-works-…-french.tsx`. How to write them: docs/french.md. */
export const maths: French = {
  "Working it out": "Calcul en cours",
  "{n} duels per song": ["{n} duel par titre", "{n} duels par titre"],
  "Duels per song": "Duels par titre",
  "{n} steps": ["{n} étape", "{n} étapes"],
  "Song": "Titre",
  "Place": "Place",
  "Typical error, in points": "Erreur typique, en points",
  "Pairs in the right order": "Paires dans le bon ordre",
  "Elo of chess": "Elo des échecs",
  "Student, used here": "Student, utilisée ici",
  "Normal": "Normale",

  "The gap you feel, from one duel to the next": "L'écart que tu ressens, d'un duel à l'autre",
  "Move the real gap: the whole hill moves with it, and more of it passes on the side of A.": "Déplace l'écart réel : toute la colline bouge avec lui, et elle passe davantage du côté de A.",
  "Gap felt between A and B, in points": "Écart ressenti entre A et B, en points",
  "How often it is felt": "Fréquence à laquelle on le ressent",
  "For a real gap of {gap} points, the gap felt is above zero {share} of the time.": "Pour un écart réel de {gap} points, l'écart ressenti est au-dessus de zéro {share} du temps.",
  "Real gap": "Écart réel",
  "A is {gap} points ahead": "A a {gap} points d'avance",
  "You choose A": "Tu choisis A",
  "You choose B": "Tu choisis B",

  "What someone answers, by the real gap": "Ce qu'on répond, selon l'écart réel",
  "The chance of each answer for a gap from -800 to 800 points: the wider the gap, the more often the answer is much better.":
    "La chance de chaque réponse pour un écart de -800 à 800 points : plus l'écart est grand, plus la réponse est souvent « bien mieux ».",
  "Real gap between the two songs, in points": "Écart réel entre les deux titres, en points",
  "Chance of each answer": "Chance de chaque réponse",
  "Worse": "Moins bien",
  "Much worse": "Bien moins bien",
  "“Much better” from {gap}": "« Bien mieux » dès {gap}",
  "Gap from which this person says much better": "Écart à partir duquel cette personne dit bien mieux",

  "What one duel teaches": "Ce qu'un duel apprend",
  "An even duel with only a winner counts as 1.": "Un duel équilibré avec seulement un gagnant compte pour 1.",
  "The information of a duel falls as the gap grows. With much better as an answer, it stays near 1 up to 400 points.":
    "L'information d'un duel baisse quand l'écart grandit. Avec la réponse bien mieux, elle reste proche de 1 jusqu'à 400 points.",
  "Information on the gap": "Information sur l'écart",
  "With “much better”": "Avec « bien mieux »",
  "Only a winner": "Seulement un gagnant",

  "One step, or all the way": "Un pas, ou tout le chemin",
  "Mean of {listeners} simulated listeners, who each rank {songs} songs. Both readings see the same duels. The Elo has K = {step}.":
    "Moyenne de {listeners} personnes simulées, qui classent chacune {songs} titres. Les deux lectures voient les mêmes duels. L'Elo a K = {step}.",
  "The error of the fit falls quickly from the first duels. The error of the Elo of chess falls much more slowly.":
    "L'erreur de l'ajustement baisse vite dès les premiers duels. Celle de l'Elo des échecs baisse beaucoup plus lentement.",
  "Fit on all the duels": "Ajustement sur tous les duels",

  "How hard a rating is pulled back": "Avec quelle force un score est retenu",
  "For a spread of {spread} points. The pull of the normal law at {spread} points counts as 1.": "Pour un étalement de {spread} points. La force de la loi normale à {spread} points compte pour 1.",
  "With a normal law the pull grows without end. With a Student law it peaks near 600 points, then weakens.":
    "Avec une loi normale, la force grandit sans fin. Avec une loi de Student, elle culmine vers 600 points, puis faiblit.",
  "Distance from the start, in points": "Distance au départ, en points",
  "Pull towards 800": "Force vers 800",

  "Climbing to the most likely rating": "Grimper jusqu'au score le plus probable",
  "A song that won six duels out of eight. The width of the top is its doubt: the sharper the hill, the surer the rating.":
    "Un titre qui a gagné six duels sur huit. La largeur du sommet est son doute : plus la colline est pointue, plus le score est sûr.",
  "Rating of the song, from the start at {start}": "Score du titre, à partir du départ à {start}",
  "How well it explains the answers": "À quel point il explique les réponses",
  "After {step} steps the song is {gap} points from the start, close to the top of the hill.": "Après {step} étapes, le titre est à {gap} points du départ, près du sommet de la colline.",
  "Steps": "Étapes",
  "Last step": "Dernier pas",

  "A simulated listener, whose real tastes are known": "Une personne simulée, dont on connaît les vrais goûts",
  "Each dot is one of {songs} songs. On the diagonal, its rating is exact; the bars are the margins. Both readings see the same duels. The Elo has K = {step} and takes “much better” as a win.":
    "Chaque point est l'un des {songs} titres. Sur la diagonale, son score est exact ; les barres sont les marges. Les deux lectures voient les mêmes duels. L'Elo a K = {step} et prend « bien mieux » pour une victoire.",
  "Reading of the duels": "Lecture des duels",
  "Another listener": "Une autre personne",
  "Real rating, hidden from the app": "Vrai score, caché à l'appli",
  "Rating found": "Score trouvé",
  "After {rounds} duels per song, {share} of the pairs are in the right order, with a typical error of {error} points.":
    "Après {rounds} duels par titre, {share} des paires sont dans le bon ordre, avec une erreur typique de {error} points.",

  "Ties melt away as you play": "Les égalités fondent à mesure que tu joues",
  "Each bar is the margin of a song. Songs tied for now share a place, and a colour. The others are grey.":
    "Chaque barre est la marge d'un titre. Les titres à égalité pour l'instant partagent une place, et une couleur. Les autres sont en gris.",
  "After {rounds} duels per song, {tied} songs of {songs} are tied with another.": "Après {rounds} duels par titre, {tied} titres sur {songs} sont à égalité avec un autre.",

  "Who plays next?": "Qui joue ensuite ?",
  "The shortest bar wins. Here the ratings stay still, so that one can follow: in the app they move after each answer.":
    "La barre la plus courte gagne. Ici, les scores ne bougent pas, pour qu'on puisse suivre : dans l'appli, ils bougent après chaque réponse.",
  "<b>{first}</b> has waited the longest. It meets <b>{second}</b>.": "<b>{first}</b> attend depuis le plus longtemps. Il rencontre <b>{second}</b>.",
  "Play it": "Jouer ce duel",
  "Price to meet {song}, in points:": "Prix pour rencontrer {song}, en points :",
  "gap": "écart",
  "already met": "déjà vus",
  "plays": "joue",

  "Doubt comes back with time": "Le doute revient avec le temps",
  "It stops at {spread} points, the doubt on a song that has never played. This is a real ceiling of the calculation.":
    "Il s'arrête à {spread} points, le doute sur un titre qui n'a jamais joué. C'est un vrai plafond du calcul.",
  "The doubt on a rating grows quickly in the first months, then more slowly, up to the doubt of a new song.":
    "Le doute sur un score grandit vite les premiers mois, puis plus lentement, jusqu'au doute d'un nouveau titre.",
  "Months since the end of the period": "Mois depuis la fin de la période",
  "Doubt on the rating, in points": "Doute sur le score, en points",
  "Doubt": "Doute",
  "{n} months later": ["{n} mois plus tard", "{n} mois plus tard"],
  "{doubt} points at first": "{doubt} points au début",
  "Doubt at the end of the period": "Doute à la fin de la période",

  "How rare a lead is": "À quel point une avance est rare",
  "The chance that an ordinary list has a first song this far ahead. The same lead is rarer in a short list, except at the far end.":
    "La chance qu'une liste ordinaire ait un premier titre aussi loin devant. La même avance est plus rare dans une liste courte, sauf tout au bout.",
  "Lead of the first over the mean of the others, in standard deviations": "Avance du premier sur la moyenne des autres, en écarts types",
  "Ordinary lists with such a lead": "Listes ordinaires avec une telle avance",
  "{lead} deviations": "{lead} écarts types",

  "What one person's duels count for": "Ce que pèsent les duels d'une personne",
  "The duels of one person on a song count less and less for the group, and never reach a limit of a few duels.":
    "Les duels d'une personne sur un titre comptent de moins en moins pour le groupe, sans jamais atteindre une limite de quelques duels.",
  "Duels played by one person on a song": "Duels joués par une personne sur un titre",
  "Duels they count for": "Nombre de duels pour lesquels ils comptent",
  "Count for": "Comptent pour",
  "Tastes {gap} points apart": "{gap} points entre les goûts",
  "How far apart the tastes of the group are": "Écart entre les goûts du groupe",

  "Five people, one song": "Cinq personnes, un titre",
  "The bars are one doubt on each side. The larger the dot, the more the opinion weighs: the plain mean on one side, the weights of the formula below on the other.":
    "Les barres font un doute de chaque côté. Plus le point est gros, plus l'avis pèse : la moyenne simple d'un côté, les poids de la formule ci-dessous de l'autre.",
  "Many duels": "Beaucoup de duels",
  "A good number": "Un bon nombre",
  "Some": "Quelques-uns",
  "A few": "Peu",
  "Hardly any": "Presque aucun",
  "As rated": "Scores tels quels",
  "Caution taken back": "Sans la prudence",
  "What is combined": "Ce qui est combiné",
  "Together, these five opinions put the song {gap} points above the start.": "Ensemble, ces cinq avis placent le titre {gap} points au-dessus du départ.",
  "Together": "Ensemble",
  "Rating of the song, in points from the start": "Score du titre, en points depuis le départ",

  "Two favourites hide each other": "Deux préférés se cachent l'un l'autre",
  "The band is two deviations around the mean of the songs compared with. The hollow dot is left out.":
    "La bande fait deux écarts types autour de la moyenne des titres auxquels on compare. Le point creux est laissé de côté.",
  "The first, against all the others": "Le premier, contre tous les autres",
  "The second, without the first": "Le deuxième, sans le premier",
  "{row}: {gap} deviations ahead.": "{row} : {gap} écarts types d'avance.",
  "{gap} deviations ahead": "{gap} écarts types d'avance",
  "Common rating": "Score commun",

  "Two people, the same songs": "Deux personnes, les mêmes titres",
  "Each dot is a song. In purple, both lean the same way; in orange, one loves what the other leaves. The opinions are made up.":
    "Chaque point est un titre. En violet, les deux penchent du même côté ; en orange, l'un aime ce que l'autre laisse. Les avis sont inventés.",
  "Your opinion, in standard deviations": "Ton avis, en écarts types",
  "Their opinion": "Son avis",
  "With a correlation of {rho}, two songs are put in the same order {share} of the time.": "Avec une corrélation de {rho}, deux titres sont mis dans le même ordre {share} du temps.",
  "Correlation {rho}": "Corrélation {rho}",
  "Correlation, in hundredths": "Corrélation, en centièmes",

  "The first song of an ordinary list": "Le premier titre d'une liste ordinaire",
  "A first song in an ordinary list of n is about as far ahead as one song in n. The lowest chances enter the final.":
    "Le premier titre d'une liste ordinaire de n est à peu près aussi loin devant qu'un titre sur n. Les plus petites chances entrent en finale.",
  "With the chance alone, long lists get much lower figures. With the whole size, every list gets the same. The square root is in between.":
    "Avec la chance seule, les longues listes ont des chiffres bien plus bas. Avec la taille entière, toutes les listes ont le même. La racine carrée est entre les deux.",
  "Songs in the list": "Titres dans la liste",
  "Chance read": "Chance lue",
  "Whole size, n": "Taille entière, n",
  "Square root, used here": "Racine carrée, utilisée ici",
  "Chance alone, 1": "Chance seule, 1",

  "How fast the order comes": "À quelle vitesse l'ordre arrive",
  "The three measures of the table, joined by lines. A ranking made by luck has half of its pairs in order.":
    "Les trois mesures du tableau, reliées par des lignes. Un classement fait au hasard a la moitié de ses paires dans l'ordre.",
  "Pairs in the right order by duels per song: clear-cut tastes go from 78 to 95 percent, close ones from 70 to 88 percent.":
    "Paires dans le bon ordre selon les duels par titre : les goûts tranchés vont de 78 à 95 pour cent, les goûts proches de 70 à 88 pour cent.",
  "Clear-cut tastes": "Goûts tranchés",
  "Close tastes": "Goûts proches",

  "Filling the holes": "Remplir les trous",
  "{people} made-up people and {albums} albums. The app keeps 32 numbers for each person and each song; this figure keeps 3.":
    "{people} personnes inventées et {albums} albums. L'appli garde 32 nombres pour chaque personne et chaque titre ; cette figure en garde 3.",
  "Loved": "Adoré",
  "Left behind": "Laissé derrière",
  "Large: told. Small: guessed.": "Grand : dit. Petit : deviné.",
  "A line per person, a column per song, albums side by side": "Une ligne par personne, une colonne par titre, les albums côte à côte",
  "After {turn} turns, the guesses put {share} of the pairs of songs in the right order.": "Après {turn} tours, ce qui est deviné met {share} des paires de titres dans le bon ordre.",
  "{n} turns": ["{n} tour", "{n} tours"],
  "Nothing learned": "Rien d'appris",
  "Turns of the calculation": "Tours du calcul",
  "Guesses: pairs in the right order": "Deviné : paires dans le bon ordre",

  "One large table, two small ones": "Un grand tableau, deux petits",
  "For 10,000 people and 50,000 songs, 500 million cells become 1.9 million numbers.": "Pour 10 000 personnes et 50 000 titres, 500 millions de cases deviennent 1,9 million de nombres.",
  "The table of people by songs is replaced by a tall table of people and a wide table of songs, 32 numbers deep.":
    "Le tableau des personnes et des titres est remplacé par un tableau haut des personnes et un tableau large des titres, de 32 nombres de profondeur.",
  "Opinions": "Avis",
  "almost empty": "presque vide",
  "People // in a drawing": "Personnes",
  "{n} each": "{n} chacun",

  "Two tastes are two directions": "Deux goûts sont deux directions",
  "Each dot is a song. Someone loves the songs on the side of their arrow, and leaves those behind it.":
    "Chaque point est un titre. On aime les titres du côté de sa flèche, et on laisse ceux qui sont derrière.",
  "With {angle} degrees between them, two people agree on {share} of the songs.": "Avec {angle} degrés entre elles, deux personnes sont d'accord sur {share} des titres.",
  "Them": "L'autre",
  "Both love": "Aimé des deux",
  "Both leave": "Laissé des deux",
  "They disagree": "Pas d'accord",
  "{angle}° apart": "{angle}° d'écart",
  "Angle between the two tastes": "Angle entre les deux goûts",
  "Closeness": "Proximité",
  "Songs they agree on": "Titres sur lesquels on est d'accord",

  "Finding one's neighbours without meeting everyone": "Trouver ses voisins sans croiser tout le monde",
  "Each dot is a person, placed in the plane here instead of in 32 dimensions. The cross is the taste one looks for.":
    "Chaque point est une personne, placée ici dans le plan au lieu de 32 dimensions. La croix est le goût que l'on cherche.",
  "Step {step}: {seen} people looked at among {people}.": "Étape {step} : {seen} personnes regardées parmi {people}.",
  "Step {step}": "Étape {step}",
  "Steps of the search": "Étapes de la recherche",
  "Floor": "Étage",
  "One in five": "Un sur cinq",
  "One in twenty-five": "Un sur vingt-cinq",
  "People looked at": "Personnes regardées",
  "{seen} of {people}": "{seen} sur {people}",

  "How close the people suggested are": "À quel point les personnes proposées sont proches",
  "Measured on made-up crowds of four sizes, joined by lines. 100% would be the very same taste.": "Mesuré sur des foules inventées de quatre tailles, reliées par des lignes. 100 %, ce serait exactement le même goût.",
  "The best possible goes from 60 to 80 percent. The vectors followed by the score reach 33 to 47 percent, a little above music in common.":
    "Le meilleur possible va de 60 à 80 pour cent. Les vecteurs suivis de la compatibilité atteignent 33 à 47 pour cent, un peu au-dessus de la musique en commun.",
  "People in the crowd, on a logarithmic scale": "Personnes dans la foule, sur une échelle logarithmique",
  "Link between the true tastes": "Lien entre les vrais goûts",
  "Best possible": "Meilleur possible",
  "Vectors, then score": "Vecteurs, puis compatibilité",
  "Music in common, then score": "Musique en commun, puis compatibilité",

  "What the shared music decides": "Ce que décide la musique partagée",
  "Ratings that are still in doubt count for less than a song each.": "Les scores encore incertains comptent chacun pour moins d'un titre.",
  "With no song in common, the vectors decide alone. With 40, the shared music decides half. With 120, three quarters.":
    "Sans titre en commun, les vecteurs décident seuls. Avec 40, la musique partagée décide de la moitié. Avec 120, des trois quarts.",
  "Songs that both have ranked": "Titres classés par les deux",
  "Part of the closeness": "Part de la proximité",
  "Vectors": "Vecteurs",
  "Shared music": "Musique partagée",
  "{n} songs in common": ["{n} titre en commun", "{n} titres en commun"],

  "Watch the map draw itself": "Regarde la carte se dessiner",
  "Made-up people from five families of tastes, one colour each, and a few loners in grey. The calculation does not know the families. The axes mean nothing, so they have no title.":
    "Des personnes inventées de cinq familles de goûts, une couleur pour chacune, et quelques solitaires en gris. Le calcul ne connaît pas les familles. Les axes ne veulent rien dire, donc ils n'ont pas de titre.",
  "After {steps} steps, {share} of the closest neighbours are still neighbours on the map.": "Après {steps} étapes, {share} des plus proches voisins sont encore voisins sur la carte.",
  "Steps of the drawing": "Étapes du dessin",
  "True neighbours kept, of the ten closest": "Vrais voisins gardés, parmi les dix plus proches",

  "Why the far ones are let go": "Pourquoi on lâche les plus lointains",
  "Both are brought to 1 for two people at the same place.": "Les deux sont ramenées à 1 pour deux personnes au même endroit.",
  "The normal law falls to nearly zero beyond a distance of two. The Student law stays well above it.":
    "La loi normale tombe presque à zéro au-delà d'une distance de deux. La loi de Student reste bien au-dessus.",
  "Distance between two people on the map": "Distance entre deux personnes sur la carte",
  "Nearness": "Voisinage",
  "Student, on the map": "Student, sur la carte",
  "{distance} apart": "Distance de {distance}",

  "Only what you look at is sent": "Seul ce que tu regardes est envoyé",
  "For 50,000 people spread evenly. In purple, the squares that are asked for; the frame is the screen.":
    "Pour 50 000 personnes réparties également. En violet, les carrés demandés ; le cadre est l'écran.",
  "Level {level}: {sent} of {squares} squares are asked for.": "Niveau {level} : {sent} carrés sur {squares} sont demandés.",
  "From afar": "De loin",
  "Closer": "Plus près",
  "Closest // to what is looked at": "Au plus près",
  "How close one looks": "Distance d'où l'on regarde",
  "New people on this level": "Nouvelles personnes à ce niveau",
  "Sent to you": "Envoyées chez toi",

  "Niche or mainstream?": "Niche ou mainstream ?",
  "Touch anyone on the map. In purple, the people who share their taste.": "Touche n'importe qui sur la carte. En violet, les personnes qui partagent son goût.",
  "The most common": "Le plus courant",
  "The rarest": "Le plus rare",
  "{share} of the people share this taste; {more} have a more common one.": "{share} des personnes partagent ce goût ; {more} en ont un plus courant.",
  "Share this taste": "Partagent ce goût",
  "Have a more common one": "En ont un plus courant",

  "Logistic // the name of a law": "Logistique",
  "answer // in a formula": "réponse",
  "answers // in a formula": "réponses",
  "chance // in a formula": "chance",
  "company // in a formula": "compagnie",
  "draw // in a formula": "égalité",
  "draws // in a formula": "égalités",
  "duels // in a formula": "duels",
  "error // in a formula": "erreur",
  "if // in a formula": "si",
  "kept between 0 and 10": "gardée entre 0 et 10",
  "likeness // in a formula": "ressemblance",
  "loser // in a formula": "perdant",
  "mean // in a formula": "moyenne",
  "old // in a formula": "ancien",
  "others // in a formula": "autres",
  "points // in a formula": "points",
  "points for // in a formula": "points pour",
  "popularity // in a formula": "popularité",
  "ranked // in a formula": "classé",
  "rarity // in a formula": "rareté",
  "weight // in a formula": "poids",
  "winner // in a formula": "gagnant",
};
