import type { French } from "../i18n";

/** How it works, and the page Privacy. How to write them: docs/french.md. */
export const how: French = {
  "Every day": "Chaque jour",
  "A few duels a day, in any of your rankings, make a streak. A day ends at midnight, wherever you are, and one day off a week does not end it.":
    "Quelques duels par jour, dans n'importe lequel de tes classements, font une série. Un jour se termine à minuit, où que tu sois, et un jour de pause par semaine ne l'arrête pas.",
  "In short": "En bref",
  "The maths": "Les maths",
  "Tastes": "Les goûts",
  "On this page": "Sur cette page",
  "Where the ratings, the duels and the records come from.": "D'où viennent les scores, les duels et les disques.",
  "The details": "Les détails",
  "With the formulas": "Avec les formules",
  "The details, on the site": "Les détails, sur le site",

  "Your answers": "Tes réponses",
  "You never give a song a mark. You only say which of two you prefer.": "Tu ne mets jamais de note à un titre. Tu dis juste lequel des deux tu préfères.",
  "You never give a song a mark. You only say which of two you prefer, and each answer says something about the gap between them.":
    "Tu ne mets jamais de note à un titre. Tu dis juste lequel des deux tu préfères, et chaque réponse en dit un peu plus sur l'écart entre eux.",
  "A swipe": "Un swipe",
  "Practise in a few duels": "M'entraîner sur quelques duels",
  "A longer swipe": "Un swipe plus long",
  "Better": "Mieux",
  "This song goes above the other.": "Ce titre passe au-dessus de l'autre.",
  "It goes far above.": "Il passe loin au-dessus.",
  "They are worth about the same.": "Ils se valent à peu près.",
  "They are worth about the same: their ratings come closer.": "Ils se valent à peu près : leurs scores se rapprochent.",
  "You don’t know one of them. Nothing changes, and both stay away for {duels} duels.": "Tu ne connais pas l'un des deux. Rien ne change, et ils ne reviennent pas avant {duels} duels.",
  "You don't know one of them. Nothing changes, and both stay away for {duels} duels.": "Tu ne connais pas l'un des deux. Rien ne change, et ils ne reviennent pas avant {duels} duels.",
  "“Much better” does not mean the same for everyone. It starts as a gap of about {gap} points, then the app learns yours from your answers: if you say it all the time, it means less.":
    "« Bien mieux » ne veut pas dire la même chose pour tout le monde. Au début, c'est un écart d'environ {gap} points, puis l'appli apprend le tien avec tes réponses : si tu le dis tout le temps, ça compte moins.",
  "“Can't choose” is read the same way: how close two songs must be depends on how often you say it.":
    "« Impossible de choisir » se lit de la même façon : à quel point deux titres doivent être proches dépend du nombre de fois où tu le dis.",
  "Undo takes your last duel out, and the ratings are calculated again without it.": "Annuler retire ton dernier duel, et les scores sont recalculés sans lui.",

  "Ratings": "Scores",
  "Every song starts at {start}. The app looks for the ratings that best explain all your answers at once: your last duel counts as much as your first.":
    "Chaque titre part de {start}. L'appli cherche les scores qui expliquent le mieux toutes tes réponses à la fois : ton dernier duel compte autant que le premier.",
  "Every song starts at {start}. The app then looks for the ratings that best explain all your answers at once. Their order does not matter: your last duel counts as much as your first.":
    "Chaque titre part de {start}. L'appli cherche ensuite les scores qui expliquent le mieux toutes tes réponses à la fois. Leur ordre n'a pas d'importance : ton dernier duel compte autant que le premier.",
  "The gap between two ratings says how likely you are to prefer one to the other.": "L'écart entre deux scores dit combien de chances tu as de préférer l'un à l'autre.",
  "The gap between two ratings is a prediction: how likely you are to prefer one to the other.": "L'écart entre deux scores est une prédiction : combien de chances tu as de préférer l'un à l'autre.",
  "The scale is the one of chess: 400 points ahead is ten wins for one loss. The chance to win is <f>1 / (1 + 10^(−gap / 400))</f>. The method is known as the Bradley–Terry model.":
    "L'échelle est celle des échecs : 400 points d'avance, c'est dix victoires pour une défaite. La chance de gagner est <f>1 / (1 + 10^(−écart / 400))</f>. La méthode s'appelle le modèle de Bradley–Terry.",
  "A rating stays near {start} until enough duels pull it away, so one lucky win does not make a favourite. How far apart the ratings spread is learned for each album or playlist.":
    "Un score reste près de {start} tant qu'il n'y a pas assez de duels pour l'en éloigner : une victoire chanceuse ne fait pas un préféré. L'étalement des scores, lui, s'apprend pour chaque album ou playlist.",
  "When you rank alone, an answer moves its two songs at once. The others follow from time to time, about once every song has had another duel: a song can move a little without having played.":
    "Quand tu classes de ton côté, une réponse fait tout de suite bouger ses deux titres. Les autres suivent de temps en temps, à peu près quand chaque titre a eu un duel de plus : un titre peut bouger un peu sans avoir joué.",
  "<b>A duel that comes back.</b> If you always give the same answer to the same two songs, giving it again proves nothing new: it counts for less. How much less is learned from your answers.":
    "<b>Un duel qui revient.</b> Si tu donnes toujours la même réponse aux deux mêmes titres, la redonner ne prouve rien de nouveau : elle compte moins. À quel point, ça s'apprend avec tes réponses.",
  "<b>The margin.</b> 1240 ±90 means that the real rating is most likely between 1150 and 1330. This is not a guarantee: with ordinary tastes, it holds a little over nine times out of ten, and less often with very clear-cut tastes. It shrinks as you play. You can show it from the settings.":
    "<b>La marge.</b> 1240 ±90 veut dire que le vrai score est très probablement entre 1150 et 1330. Ce n'est pas une garantie : avec des goûts ordinaires, c'est vrai un peu plus de neuf fois sur dix, et moins souvent avec des goûts très tranchés. Elle rétrécit à mesure que tu joues. Tu peux l'afficher depuis les réglages.",
  "<b>Tied for now.</b> Two songs are tied when their ratings are nearly the same, so that their order is a toss-up. With ±100 each, that is within 3 or 4 points. It is rare: elsewhere, the margins say how sure the order is. The closest songs are put together first, and all the songs of a group are tied with each other.":
    "<b>À égalité pour l'instant.</b> Deux titres sont à égalité quand leurs scores sont presque les mêmes : leur ordre se joue à pile ou face. Avec ±100 chacun, c'est à 3 ou 4 points près. C'est rare : ailleurs, les marges disent à quel point l'ordre est sûr. Les titres les plus proches sont réunis d'abord, et tous les titres d'un groupe sont à égalité entre eux.",
  "<b>A song that stands out.</b> Once every song is placed, the page says when the first one is further ahead than in {share} of ordinary rankings.":
    "<b>Un titre qui se détache.</b> Une fois tous les titres placés, la page dit quand le premier a plus d'avance que dans {share} des classements ordinaires.",
  "<b>Over the years.</b> Tastes move. A year after the first duel, the ratings become new starting points, and the older duels no longer weigh on them.":
    "<b>Au fil des ans.</b> Les goûts changent. Un an après le premier duel, les scores deviennent de nouveaux points de départ, et les anciens duels ne pèsent plus dessus.",
  "Gap between the two ratings": "Écart entre les deux scores",
  "Rated {rating}": "Score {rating}",
  "No gap: it could go either way": "Aucun écart : c'est pile ou face",
  "{n} points apart": ["{n} point d'écart", "{n} points d'écart"],
  "{n}%": "{n} %",
  "{from} to {to}%": "{from} à {to} %",

  "Choice of the duels": "Choix des duels",
  "Each duel is chosen to teach as much as possible: the song that has played least, against the one with the closest rating. One in {often} is a surprise.":
    "Chaque duel est choisi pour en apprendre le plus possible : le titre qui a le moins joué, contre celui dont le score est le plus proche. Un sur {often} est une surprise.",
  "Each duel is chosen to teach as much as possible: the song that has played least, against the one with the closest rating. When one is far ahead, your answer is known in advance.":
    "Chaque duel est choisi pour en apprendre le plus possible : le titre qui a le moins joué, contre celui dont le score est le plus proche. Quand l'un des deux est loin devant, on connaît ta réponse d'avance.",
  "One duel in {often} is a surprise: two songs at random.": "Un duel sur {often} est une surprise : deux titres au hasard.",
  "New songs go first, until they have played {duels} duels. After that, the best {share} play {times} times as often as the others, since their order matters most.":
    "Les nouveaux titres passent d'abord, jusqu'à ce qu'ils aient joué {duels} duels. Ensuite, les meilleurs ({share}) jouent {times} fois plus souvent que les autres, car c'est leur ordre qui compte le plus.",
  "Each time two songs have already met counts as {cost} more points between them, so the same pair does not come back while there is a better one.":
    "Chaque fois que deux titres se sont déjà rencontrés compte comme {cost} points de plus entre eux : la même paire ne revient pas tant qu'il y en a une meilleure.",
  "Which song is on the left is drawn at random.": "Le titre qui se trouve à gauche est tiré au sort.",

  "Doses": "Doses",
  "Hearing the same songs over and over is tiring, so a pause comes once each has played {duels} duels, or after {long} duels of a long playlist. You can always keep going.":
    "Réentendre les mêmes titres en boucle, ça fatigue : une pause arrive quand chacun a joué {duels} duels, ou après {long} duels d'une longue playlist. Tu peux toujours continuer.",
  "Hearing the same songs over and over is tiring. So in one dose, a song plays {duels} duels at most, and two songs meet only once. When no pair is left, the app suggests ranking something else. You can always keep going: another dose begins.":
    "Réentendre les mêmes titres en boucle, ça fatigue. Alors dans une dose, un titre joue {duels} duels au plus, et deux titres ne se rencontrent qu'une fois. Quand il ne reste plus de paire, l'appli te propose de classer autre chose. Tu peux toujours continuer : une autre dose commence.",
  "A dose is about one duel per song: 12 for an album of 12. From {long} songs, that would be too long, and the pause comes every {duels} duels instead.":
    "Une dose, c'est environ un duel par titre : 12 pour un album de 12. À partir de {long} titres, ce serait trop long, et la pause arrive plutôt tous les {duels} duels.",
  "Your very first set of duels is shorter: {duels} duels, to see what it gives.": "Ton tout premier set de duels est plus court : {duels} duels, pour voir ce que ça donne.",
  "After more than an hour without a duel, you start afresh. Leaving the page changes nothing.": "Après plus d'une heure sans duel, une nouvelle dose commence. Quitter la page ne change rien.",
  "A song may play twice in a row, never three times, unless there are too few of them.": "Un titre peut jouer deux fois de suite, jamais trois, sauf s'il y en a trop peu.",
  "Two exceptions: a song added to a ranking already settled may play more, to find its place. And a short first dose may last one more duel, so that it ends with a top three.":
    "Deux exceptions : un titre ajouté à un classement déjà stable peut jouer plus, pour trouver sa place. Et une première dose courte peut durer un duel de plus, pour finir avec un top 3.",

  "A ranking wins a record once every one of its songs has played enough. A duel counts for both of its songs, so for an album of {songs} songs:":
    "Un classement gagne un disque quand tous ses titres ont assez joué. Un duel compte pour ses deux titres, donc pour un album de {songs} titres :",
  "A ranking earns a record once every one of its songs has played enough: {gold}, then {platinum}, then {diamond} duels. The song that played least decides.":
    "Un classement gagne un disque quand tous ses titres ont assez joué : {gold}, puis {platinum}, puis {diamond} duels. C'est le titre qui a le moins joué qui décide.",
  "{record}: {rounds} duels for each song, {duels} in all for {songs} songs": "{record} : {rounds} duels par titre, {duels} en tout pour {songs} titres",
  "{n} duels for each song": ["{n} duel par titre", "{n} duels par titre"],
  "in all": "en tout",
  "With {songs} songs, {duels} duels before the first pause": "Avec {songs} titres, {duels} duels avant la première pause",
  "Number of songs": "Nombre de titres",
  "Record": "Disque",
  "Duels, at least": "Duels, au moins",
  "Pairs in order": "Paires dans l'ordre",
  "The share of pairs in the right order comes from simulated listeners, whose real tastes are known, on an album of 12 songs. It is lower when someone likes all the songs about the same, higher when their tastes are clear-cut.":
    "La part des paires dans le bon ordre vient de personnes simulées, dont on connaît les vrais goûts, sur un album de 12 titres. Elle est plus basse quand quelqu'un aime tous les titres à peu près autant, plus haute quand ses goûts sont tranchés.",
  "From gold to diamond, the order gains a little, and the ratings come about twice as close to the real ones. Even a diamond is not perfect.":
    "De l'or au diamant, l'ordre s'améliore un peu, et les scores sont environ deux fois plus proches des vrais. Même un diamant n'est pas parfait.",
  "A song added to a playlist takes the record back until it has caught up.": "Quand un titre s'ajoute à une playlist, elle perd son disque jusqu'à ce qu'il ait rattrapé les autres.",

  "The popularity of a song is how often someone taken at random prefers it to another song of the album, out of ten. 5 is as often as not, and a 10 is rare.":
    "La popularité d'un titre dit, sur dix, à quelle fréquence une personne prise au hasard le préfère à un autre titre de l'album. 5, c'est une fois sur deux, et un 10 est rare.",
  "The popularity of a song is how often someone taken at random prefers it to another song of the album, out of ten. 5 is as often as not. A 10 is rare: nearly everyone has to prefer it to nearly every other song.":
    "La popularité d'un titre dit, sur dix, à quelle fréquence une personne prise au hasard le préfère à un autre titre de l'album. 5, c'est une fois sur deux. Un 10 est rare : il faut que presque tout le monde le préfère à presque tous les autres.",
  "It follows the gaps, not only the places: a song far ahead scores more than one that is first by a hair. And it compares the songs of one album, never two albums.":
    "Elle suit les écarts, pas seulement les places : un titre loin devant a plus de popularité qu'un premier de justesse. Et elle compare les titres d'un même album, jamais deux albums.",
  "When one, two or three songs are far above all the others, they are everyone's favourites, at the top of the page. Many albums have none.":
    "Quand un, deux ou trois titres sont loin au-dessus de tous les autres, ce sont les préférés de tout le monde, en haut de la page. Beaucoup d'albums n'en ont aucun.",
  "A precise ranking weighs more than one barely started, up to a limit: nobody weighs like a crowd, however much they play. The more people disagree, the closer to 5 everything gets.":
    "Un classement précis pèse plus qu'un autre à peine commencé, jusqu'à une limite : personne ne pèse autant qu'une foule, même en jouant beaucoup. Plus les gens sont en désaccord, plus tout se rapproche de 5.",
  "A ranking counts once its songs have played {duels} duels on average, and in it, the songs with at least {duels} duels. A song has no mark until enough people have ranked it.":
    "Un classement compte quand ses titres ont joué {duels} duels en moyenne, et dedans, les titres qui ont au moins {duels} duels. Un titre n'a pas de popularité tant que trop peu de personnes l'ont classé.",
  "Only public profiles count. Hidden rankings and those of guests are left out. The page says how many people rank it.":
    "Seuls les profils publics comptent. Les classements cachés et ceux des personnes sans compte sont laissés de côté. La page dit combien de personnes classent l'album.",

  "With friends": "Entre amis",
  "When friends and you have played enough on the same album or playlist, “Friends” puts all your duels together, and says who counts. Each has one voice: playing ten times more does not weigh ten times more.":
    "Quand tes amis et toi avez assez joué sur le même album ou la même playlist, « Amis » réunit tous vos duels, et dit qui compte. Une personne, une voix : jouer dix fois plus ne pèse pas dix fois plus.",
  "A ranking that is hidden, or of someone whose page nobody sees, never counts for the others.": "Un classement caché, ou celui de quelqu'un dont personne ne voit la page, ne compte jamais pour les autres.",
  "A group works the same way with whoever is in it, friends or not. Joining is agreeing to count there, even if nobody sees your page.":
    "Un groupe marche pareil avec les personnes qui en font partie, amis ou non. Le rejoindre, c'est accepter d'y compter, même si personne ne voit ta page.",
  "How much you are the same is the chance that you would both pick the same of two songs. At 50%, your tastes have nothing to do with each other.":
    "Votre compatibilité, c'est la chance qu'entre deux titres, vous choisissiez le même. À 50 %, vos goûts n'ont aucun lien.",
  "Your friends see what you ranked lately and which songs you prefer, unless you hid it or nobody sees your page.": "Tes amis voient ce que tu as classé récemment et quels titres tu préfères, sauf si tu l'as caché ou si personne ne voit ta page.",
  "<b>The ranking of friends.</b> Everyone has their own ranking. When friends and you have played enough on the same album or playlist, “Friends” puts all your duels together, and says who counts. One person, one voice: playing ten times more does not weigh ten times more. Of a playlist, only the songs that all of you have are ranked. A hidden ranking or a private profile never counts for the others.":
    "<b>Le classement entre amis.</b> Chaque personne a son propre classement. Quand tes amis et toi avez assez joué sur le même album ou la même playlist, « Amis » réunit tous vos duels, et dit qui compte. Une personne, une voix : jouer dix fois plus ne pèse pas dix fois plus. D'une playlist, seuls les titres que vous avez tous sont classés. Un classement caché ou un profil privé ne compte jamais pour les autres.",
  "<b>Groups.</b> A group does the same with people of your choice, friends or not: flatmates, a team, a class. Its ranking is the same for whoever looks. Joining is agreeing to count in it, even with a private profile, whose name only the members see. Someone who leaves no longer counts. Whoever makes a group manages it, and can name other managers.":
    "<b>Les groupes.</b> Un groupe fait pareil avec les personnes de ton choix, amis ou non : une coloc, une équipe, une classe. Son classement est le même pour toutes les personnes qui le regardent. Le rejoindre, c'est accepter d'y compter, même avec un profil privé, dont seuls les membres voient le nom. Quelqu'un qui part ne compte plus. La personne qui crée un groupe en est responsable, et peut nommer d'autres responsables.",
  "<b>Compatibility.</b> The chance that you and someone else would pick the same of two songs. At 50%, your tastes have nothing to do with each other.":
    "<b>La compatibilité.</b> La chance qu'entre deux titres, une autre personne et toi choisissiez le même. À 50 %, vos goûts n'ont aucun lien.",
  "<b>What friends rank.</b> Your friends see on their home page what you ranked lately and which songs you prefer, unless you hid it or your profile is private.":
    "<b>Ce que tes amis classent.</b> Tes amis voient sur leur accueil ce que tu as classé récemment et quels titres tu préfères, sauf si tu l'as caché ou si ton profil est privé.",
  "Compatibility uses the albums and playlists you both ranked, each on your own, with at least {songs} songs in common that both of you have played enough.":
    "La compatibilité se base sur les albums et les playlists que vous avez classés chacun de votre côté, avec au moins {songs} titres en commun qui ont assez joué chez vous deux.",
  "It does not compare places, but how far each song is from the average of your own ranking. A song you both love, or both leave behind, brings you closer; one that divides you does the opposite; one you both find ordinary hardly counts.":
    "Elle ne compare pas les places, mais la distance entre chaque titre et la moyenne de ton propre classement. Un titre que vous adorez tous les deux, ou que vous laissez tous les deux derrière, vous rapproche ; un titre qui vous divise fait l'inverse ; un titre que vous trouvez tous les deux ordinaire compte à peine.",
  "It starts from 50% and moves away as evidence comes in. With one album in common, it is only an early guess.":
    "Elle part de 50 % et s'en éloigne à mesure que les indices arrivent. Avec un seul album en commun, ce n'est qu'une première estimation.",
  "Hidden rankings of the other person do not count: the score would give them away. Only a link to compare, which they send or answer, can show it.":
    "Les classements cachés de l'autre personne ne comptent pas : le pourcentage les trahirait. Seul un lien pour comparer, qu'elle envoie ou auquel elle répond, peut le montrer.",

  "The mix": "Le mix",
  "{duels} duels from everything you rank, each between two songs of the same album or playlist. Each answer counts there, as if you had opened it.":
    "{duels} duels tirés de tout ce que tu classes, chacun entre deux titres du même album ou de la même playlist. Chaque réponse compte dans ce classement, comme si tu l'avais ouvert.",
  "A mix draws its duels from everything you rank. Both songs of a duel always come from the same album or playlist, and the next duel comes from another one. Each answer counts in that ranking, as if you had opened it.":
    "Un mix tire ses duels de tout ce que tu classes. Les deux titres d'un duel viennent toujours du même album ou de la même playlist, et le duel suivant vient d'ailleurs. Chaque réponse compte dans ce classement, comme si tu l'avais ouvert.",
  "Each ranking has its chances: more when you played it lately, and when its next record is close. After a few, the mix comes back to those it has met, so that they move forward: about ten rankings in {duels} duels.":
    "Chaque classement a ses chances : plus quand tu y as joué récemment, et quand son prochain disque est proche. Au bout de quelques-uns, le mix revient à ceux qu'il a déjà croisés, pour qu'ils avancent : une dizaine de classements en {duels} duels.",
  "Never the same ranking twice in a row, seldom the same artist. Now and then, one you never started. A ranking you have heard enough of leaves its place to the others.":
    "Jamais le même classement deux fois de suite, rarement le même artiste. De temps en temps, un classement que tu n'as jamais commencé. Celui que tu as assez entendu laisse sa place aux autres.",
  "The other mixes keep to one kind of ranking: the closest to a record, those you left alone, or those you hardly ranked. Left alone means about {visits} times as long as you usually stay away: a few days if you play every day, weeks if you come now and then.":
    "Les autres mix s'en tiennent à un type de classement : les plus proches d'un disque, ceux que tu as laissés de côté, ou ceux que tu as encore peu classés. Laissé de côté, c'est environ {visits} fois ton absence habituelle : quelques jours si tu joues tous les jours, des semaines si tu viens de temps en temps.",

  "A rating only means something inside its own album. So the songs that stand out most in your rankings meet in a final, and the first {favourites} are your favourites.":
    "Un score n'a de sens que dans son album. Alors les titres qui se détachent le plus dans tes classements se retrouvent en finale, et les {favourites} premiers sont tes préférés.",
  "A rating only means something inside its own album: 1200 here is not 1200 there. So the songs that stand out most in your rankings meet in a final, and the first {favourites} are the favourites on your profile.":
    "Un score n'a de sens que dans son album : 1200 ici, ce n'est pas 1200 là-bas. Alors les titres qui se détachent le plus dans tes classements se retrouvent en finale, et les {favourites} premiers sont les préférés de ton profil.",
  "Up to {finalists} songs enter, {each} per ranking at most, and only one version of a song. What counts is how rare such a lead is: how far ahead of the rest the song is, how spread out the others are, and how sure the ratings are.":
    "Jusqu'à {finalists} titres y entrent, {each} par classement au plus, et une seule version d'un même titre. Ce qui compte, c'est à quel point une telle avance est rare : combien le titre devance les autres, combien les autres sont étalés, et combien les scores sont sûrs.",
  "It opens with {rankings} rankings that are far enough along. Yours only: neither hidden nor shared.": "Elle s'ouvre avec {rankings} classements assez avancés. Les tiens seulement : ni cachés, ni partagés.",
  "It is over once each finalist has played {duels} duels. Later, a song that stands out more can come and challenge them. Your first {favourites} only lose their place in a duel.":
    "Elle se termine quand chaque finaliste a joué {duels} duels. Plus tard, un titre qui se détache davantage peut venir les défier. Tes {favourites} premiers ne perdent leur place que dans un duel.",
  "The duels of the final change no other rating. Before it is over, the favourites of your profile are a guess.":
    "Les duels de la finale ne changent aucun autre score. Avant la fin, les préférés de ton profil sont une estimation.",

  "Choosy keeps what it needs to rank your music and to compare it with your friends’. No ads, nothing sold, nobody follows you elsewhere.":
    "Choosy garde ce qu'il lui faut pour classer ta musique et la comparer à celle de tes amis. Pas de pub, rien n'est vendu, personne ne te suit ailleurs.",
  "What we keep": "Ce qu'on garde",
  "Your email address and your password, scrambled so that nobody can read it. Without an account, neither.":
    "Ton adresse e-mail et ton mot de passe, brouillé pour que personne ne puisse le lire. Sans compte, ni l'une ni l'autre.",
  "If you sign in with Apple, the number that Apple gives you for Choosy, and the address you choose to share, which may be a hidden one. No password then.":
    "Si tu te connectes avec Apple, le numéro qu'Apple te donne pour Choosy, et l'adresse que tu choisis de partager, qui peut être une adresse masquée. Dans ce cas, pas de mot de passe.",
  "Your name, the drawing you chose, the networks you give, and the covers you send, without the place where they were taken.": "Ton nom, le dessin que tu as choisi, les réseaux que tu donnes, et les pochettes que tu envoies, sans le lieu où elles ont été prises.",
  "Your albums and playlists, each of your duels, your friends and your groups.": "Tes albums et tes playlists, chacun de tes duels, tes amis et tes groupes.",
  "The suggestions you put away, so that they do not come back.": "Les suggestions que tu as demandé à ne plus voir, pour qu'elles ne reviennent pas.",
  "The ideas and problems you write to us from the settings, with your account and, from the app, its version and the model of your phone. They are erased once handled.":
    "Les idées et les problèmes que tu nous écris depuis les réglages, avec ton compte et, depuis l'appli, sa version et le modèle de ton téléphone. Ils sont effacés une fois traités.",
  "The days when you came. If you link your Deezer profile, its number.": "Les jours où tu passes sur Choosy. Si tu relies ton profil Deezer, son numéro.",
  "If you allow notifications, the address that Apple gives to your phone for them, its time difference, so that nothing rings at night, and for two months what you were told, so that nothing is told twice.":
    "Si tu autorises les notifications, l'adresse qu'Apple donne à ton téléphone pour les recevoir, son décalage horaire, pour que rien ne sonne la nuit, et pendant deux mois ce qui t'a été annoncé, pour que rien ne le soit deux fois.",
  "To know who Choosy is for, we also count how many people come each day from each country, and with which phone or computer. These totals are erased after a year. We count how many times Deezer is opened from here too. Nothing says that you are among them.":
    "Pour savoir à qui sert Choosy, on compte aussi combien de personnes viennent chaque jour de chaque pays, et avec quel téléphone ou ordinateur. Ces totaux sont effacés au bout d'un an. On compte aussi combien de fois Deezer est ouvert depuis ici. Rien ne dit que tu en fais partie.",
  "Your IP address is not kept: a code made from it stays for a day, to stop robots and those who try passwords.":
    "Ton adresse IP n'est pas gardée : un code fabriqué à partir d'elle reste une journée, pour arrêter les robots et ceux qui essaient des mots de passe.",
  "What others see": "Ce que voient les autres",
  "Choosy is made to show your taste: by default, anyone with an account sees your page, your rankings, how they changed, and your groups. In the settings, you choose who sees your page: everyone, your friends or nobody. Any ranking can be hidden on its own. Nobody ever sees your email address.":
    "Choosy est fait pour montrer tes goûts : par défaut, toute personne qui a un compte voit ta page, tes classements, comment ils ont changé, et tes groupes. Dans les réglages, tu choisis qui voit ta page : tout le monde, tes amis ou personne. N'importe quel classement peut être caché à part. Personne ne voit jamais ton adresse e-mail.",
  "If you choose your friends or nobody, the others only see your name and your picture, and your rankings no longer count in the ranking of everyone.":
    "Si tu choisis tes amis ou personne, les autres ne voient que ton nom et ton avatar, et tes classements ne comptent plus dans le classement de tout le monde.",
  "Whatever you choose, the rankings you do not hide count in those of your groups, whose members see your name, and on the map of tastes, where you are a dot without a name for those who may not see your page. When you answer a link, you compare your ranking with whoever sent it and the others who answered.":
    "Quel que soit ton choix, les classements que tu ne caches pas comptent dans ceux de tes groupes, dont les membres voient ton nom, et sur la carte des goûts, où tu es un point sans nom pour les personnes qui n'ont pas le droit de voir ta page. Quand tu réponds à un lien, tu compares ton classement avec la personne qui l'a envoyé et les autres qui ont répondu.",
  "Who else is involved": "Qui d'autre intervient",
  "Vercel runs the site and Neon keeps the data, both in London. Vercel also counts the visits of the site, without cookies.":
    "Vercel fait tourner le site et Neon garde les données, tous les deux à Londres. Vercel compte aussi les visites du site, sans cookies.",
  "Deezer gives the songs, the covers and the previews. Your phone or your browser asks for some of them directly, so Deezer sees its IP address, not who you are.":
    "Deezer fournit les titres, les pochettes et les extraits. Ton téléphone ou ton navigateur en demande certains directement : Deezer voit donc son adresse IP, pas qui tu es.",
  "Apple carries the notifications of the app. If you sign in with it, Apple knows that you use Choosy, not what you do here.":
    "Apple transporte les notifications de l'appli. Si tu te connectes avec, Apple sait que tu utilises Choosy, pas ce que tu y fais.",
  "Nobody else receives anything.": "Personne d'autre ne reçoit quoi que ce soit.",
  "Leaving": "Partir",
  "“Delete my account”, in the settings, erases it at once, with your rankings, your duels, your picture, your friendships and what you wrote to us. Only totals remain, such as the number of duels played on a day.":
    "« Supprimer mon compte », dans les réglages, l'efface aussitôt, avec tes classements, tes duels, ton avatar, tes amitiés et ce que tu nous as écrit. Il ne reste que des totaux, comme le nombre de duels joués un jour donné.",
  "Without an account, what you ranked is erased by itself: after a day on the site, a month if you came by a link, two months without opening the app.":
    "Sans compte, ce que tu as classé s'efface tout seul : au bout d'un jour sur le site, d'un mois si tu es là grâce à un lien, de deux mois sans ouvrir l'appli.",
  "Your rights": "Tes droits",
  "You can ask to see, correct, take away or erase what we know of you: {address}. If our answer does not suit you, the data protection authority of your country can help: in France, the CNIL.":
    "Tu peux demander à voir, corriger, récupérer ou effacer ce qu'on sait de toi : {address}. Si notre réponse ne te convient pas, l'autorité de protection des données de ton pays peut t'aider : en France, la CNIL.",
  "Last changed on December 27, 2026.": "Dernière modification le 27 décembre 2026.",
};
