## Dimension sociale

Ce qui existe est dans [`social-rules.md`](social-rules.md). La suite, à cadrer :

- **Le goût de chacun dans une playlist partagée.** `comparison.user_id` permet de recalculer un classement par
  personne depuis l'historique.
- **Le poids de chacun**, pour qu'une personne très active n'impose pas ses goûts : voir ci-dessous.
- **Invitation par lien**, pour quelqu'un qui n'a pas encore de compte.

### Équilibre entre les personnes d'une playlist partagée

Pour plus tard. Tous les duels font bouger le même Elo : celui qui en fait le plus tire le classement de son côté,
et il n'y a jamais d'équilibre.

Ce qu'on veut :
- chacun pèse à peu près autant. Si Léa préfère A à B et Léo préfère B à A, A et B ont à peu près le même Elo,
  même si Léa a fait beaucoup plus de duels
- quelqu'un qui n'a fait que 2 ou 3 duels ne bouleverse pas les titres concernés
- son influence ne se limite pas pour autant à ces 2 ou 3 titres : à cadrer, car il n'a rien dit des autres

- beaucoup de gens avec très peu de duels chacun (album ou playlist publique) donnent quand même un classement étalé,
  où un titre nettement au-dessus du reste se voit

Piste, rien n'est décidé : **un seul classement, calculé sur les duels de tout le monde à la fois** (modèle de
Bradley-Terry, même échelle que l'Elo), au lieu d'un Elo qui bouge duel après duel.
- Le poids d'une personne est plafonné titre par titre : au-delà d'environ 5 duels sur un titre, chacun de ses duels
  compte moins.
- Le rappel vers 800 s'applique une seule fois, au total des duels d'un titre, et non à chaque personne : il s'efface
  quand les duels s'accumulent, même s'ils viennent de 100 personnes différentes.
- L'ordre des duels ne compte plus.

Écarté :
- la moyenne d'un Elo par personne : chacun repart de 800 et y reste presque avec 3 duels, donc la moyenne aussi
- un écart-type imposé : il efface l'avance réelle d'un titre qui se démarque

Première simulation (12 titres, duels au hasard). Avance d'un titre qui vaut 400 points de plus que les autres, avec
3 duels par personne :

| Personnes | Elo commun actuel | Moyenne d'un Elo par personne | Calcul commun |
|---|---|---|---|
| 5 | 63 | 32 | 158 |
| 20 | 155 | 34 | 316 |
| 100 | 310 | 36 | 388 |

Deux goûts opposés, 300 duels contre 60 : la corrélation du classement avec les goûts du plus actif passe de 0,87
(Elo actuel) à 0,05 (calcul commun), 0 étant l'équilibre.

Reste à vérifier : le réglage du plafond, le matchmaking réel, des goûts variés dans un grand groupe, le temps de calcul
sur une grande playlist, et comment afficher un classement qui se recalcule après chaque duel.

## Mise en ligne de la démo

La version de production est prête (`docker-compose.prod.yml`). Restent à choisir le serveur et le nom de domaine, et à régler
le point suivant.

## Conditions d'utilisation de Deezer

Les [conditions](https://developers.deezer.com/termsofuse) (27 octobre 2026)
n'autorisent l'écoute des extraits que par le widget Deezer (III.3) et interdisent toute copie locale du contenu (III.4).
L'application lit les extraits avec son propre lecteur, et garde titres, artistes et liens en base.

- demander à Deezer ce qui est accepté pour un projet personnel non commercial
- sinon, étudier le widget officiel pour l'écoute

## Historique d'une playlist

Voir l'évolution des Elo d'une playlist au fil des duels, reconstruite depuis `Comparison`, qui garde les notes avant
et après chaque duel : rien de plus à enregistrer.

À faire de manière optimisée :
- une seule requête pour toute la playlist, jamais une par titre
- un nombre de points limité par courbe (par jour ou tous les N duels), calculé en SQL et non dans le navigateur
- quelques titres affichés au départ (le top 5), les autres à la demande
- mesurer avec 50 000 duels avant d'ajouter un index ou un cache

Les playlists où un titre a été retiré avant le 15 décembre 2026 ont perdu les duels de ce titre : leur courbe aura des sauts.

## Simulation
Simulation python pour estimer le nombre moyen de versus nécessaires pour être proche à environ 5/10% des élos cibles,
Pour ce faire il faut faire commencer tous les tracks a 800 elo et leur attribuer au préalable un elo réel caché généré selon une distribution normale réaliste
Esuite il faudra tester le nombre moyen de versus pour atteindre la convergence approximative en faisant varier :
- le matchmaking : random vs. optimisé avec un ou plusieurs des 4 concepts principaux décrits dans la doc
- le nombre de tracks dans la playlist
- la distrubtion des élos réels cachés : entre 400 et 1600 elo ou bien entre 10 et 3200 ?

## Exportation des playlists back to Deezer

Demande l'OAuth Deezer, retiré pour l'instant ([ADR-001](adr/001-OAuth_removal.md)).

## Idées

- annuler le dernier duel
- raccourcis clavier configurables
