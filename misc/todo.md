## Simulation
Simulation python pour estimer le nombre moyen de versus nécessaires pour être proche à environ 5/10% des élos cibles,
Pour ce faire il faut faire commencer tous les tracks a 800 elo et leur attribuer au préalable un elo réel caché généré selon une distribution normale réaliste
Esuite il faudra tester le nombre moyen de versus pour atteindre la convergence approximative en faisant varier :
- le matchmaking : random vs. optimisé avec un ou plusieurs des 4 concepts principaux décrits dans la doc
- le nombre de tracks dans la playlist
- la distrubtion des élos réels cachés : entre 400 et 1600 elo ou bien entre 10 et 3200 ?

## Check all devTools errors

## Gestion des tracks invalides de Deezer avec message d'erreur

- message d'altere qui affiche le nom de chaque track qui n'a pas pu etre importé, ou qui a pu etre importé seulement partiellement
- gérer le cas des tracks que j'ai manuellement importé sur deezeret qui sont donc inconnus de l'api de deezer

## Exportation des playlists back to Deezer

## Améliorations visuelles

- changer le noid du fond
- modifier la couleur de background du bouton draw
- taille fixe pour les cartes des musiques dans la vue versus avec cut des titres de sons / albums / auteurs trop longs et caroussel
- plus grosse hitboxc sur les boutons de text (ex: 'back to main page')

## Mécanique de swipe

- possibilité de swipe avec un click and drag de la souris
- les raccourcis doivent fonctionner peut importe le focus de la souris sur la page versus (ex: actuellement quand je clique sur play le focus est sur le lecteur et la fleche vers la droite ne fait plus swipe, elle fait sélectionner le bouton play)


## Améliorations diverses

- lorsqu'on lance la preview d'un son, l'autre se mets en pause
- par défaut, une des deux previews est choisie au hasard et est jouée à chaque début de versus
- barre de son général pour toute l'application (conflit avec les barres individuelles de chaque preview?)
- ajouter un bouton pour supprimer un track d'une playlist, avec pop up de confirmation (et option 'don't show again')

## Améliorations matchmaking

- pourquoi c'est toujours les sons de meme albums qui s'affrontent initialement?

## Ajouter un menu "options"

- option pour jouer ou non une preview de son automatiquement à chaque début de versus
- keybindings?

## Errors

no preview on Breezeblocks