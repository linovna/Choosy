## Dimension sociale

Les bases sont posées (`adr/006-friends-and-shared-playlists.md`) : amis, playlists partagées avec un Elo commun,
auteur de chaque duel. La suite, à cadrer :

- **Comparer son classement avec ses amis.** Deux comptes qui ont importé la même playlist Deezer
  (`deezer_playlist_id`) ont déjà des classements comparables : titres en commun, plus gros désaccords, score de
  compatibilité. Il faut d'abord choisir qui voit un classement personnel.
- **Le goût de chacun dans une playlist partagée.** `comparison.user_id` permet de recalculer un classement par
  personne depuis l'historique.
- **Le poids de chacun**, pour qu'une personne très active n'impose pas ses goûts.
- **Invitation par lien**, pour quelqu'un qui n'a pas encore de compte.

## Conditions d'utilisation de Deezer

À régler avant de mettre la démo en ligne. Les [conditions](https://developers.deezer.com/termsofuse) (27 octobre 2026)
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

Demande l'OAuth Deezer, retiré pour l'instant (`adr/001-OAuth_removal.md`).

## Idées

- annuler le dernier duel
- transformer un compte invité en vrai compte sans perdre son classement
- raccourcis clavier configurables
- remettre un titre retiré par erreur (son Elo et ses duels sont gardés)
