## Dimension sociale

Idées à cadrer, rien n'est décidé. Elles changent la vision du produit (`01_product_vision.md`) et le schéma :
un ADR avant de coder.

- **Comparer son classement avec ses amis.** Le plus simple pour commencer : deux comptes qui ont importé la même
  playlist Deezer (`deezer_playlist_id`) ont déjà des classements comparables. Titres en commun, plus gros
  désaccords, score de compatibilité.
- **Classement collaboratif.** Plusieurs personnes jugent la même playlist et leurs duels font bouger un Elo commun.
- **Amis.** Invitation par lien ou par pseudo, et choix de qui voit un classement.

Ce qui manque aujourd'hui dans le schéma :
- une playlist appartient à un seul compte, et l'Elo est rangé dans cette playlist (`PlaylistTrack`)
- `Comparison` ne dit pas qui a voté
- il n'y a ni lien d'amitié, ni réglage de visibilité

À décider :
- collaboratif : un seul Elo commun, ou un Elo par personne et un classement commun calculé à partir d'eux ?
- le poids de chacun, pour qu'une personne très active n'impose pas ses goûts
- ce que voit un compte invité de la démo

## Mettre à jour une playlist sans perdre son classement

Aujourd'hui, les titres d'une playlist sont figés à l'import. Le seul moyen de récupérer les changements faits sur
Deezer est de réimporter, ce qui efface tous les Elo et tous les duels.

- bouton « Mettre à jour » sur la playlist, avec le bilan : titres ajoutés, titres partis
- un nouveau titre entre à 800 ; ceux qui restent gardent leur Elo et leurs duels
- un titre parti de Deezer est masqué, pas supprimé : s'il revient, il retrouve son Elo (demande une colonne dans
  `PlaylistTrack`)
- coût : environ deux requêtes Deezer par clic

À décider : un titre retiré à la main dans l'application doit-il revenir à la mise à jour ?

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
