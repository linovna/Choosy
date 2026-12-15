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

Piste, rien n'est décidé : un Elo par personne, recalculé depuis l'historique, et un Elo commun qui en est la moyenne
pondérée. Pour chaque titre, le poids d'une personne augmente avec ses duels sur ce titre, puis plafonne : peu de duels
pèsent peu, beaucoup de duels ne pèsent pas plus que le plafond. Un titre jugé par une seule personne garde l'avis
de celle-ci. Limiter seulement le nombre de duels ou le facteur K ne suffit pas : l'ordre des duels compterait encore.

À vérifier par simulation avant de choisir, surtout sur les premiers duels : goûts opposés avec 10 fois plus de duels
d'un côté, et arrivée d'une personne qui ne fait que 3 duels.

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
