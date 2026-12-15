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
