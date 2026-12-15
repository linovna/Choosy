## Dimension sociale

Ce qui existe est dans [`social-rules.md`](social-rules.md). La suite, à cadrer :

- **Le goût de chacun dans une playlist partagée.** `comparison.user_id` permet de recalculer un classement par
  personne depuis l'historique.
- **Le poids de chacun**, pour qu'une personne très active n'impose pas ses goûts : voir « À implémenter : le calcul commun ».
- **Invitation par lien**, pour quelqu'un qui n'a pas encore de compte.

### À implémenter : le calcul commun

Pour plus tard, retenu par Lino. Remplacer l'Elo qui bouge duel après duel par **un seul classement, calculé sur tous les
duels de la playlist à la fois**. Aujourd'hui, celui qui fait le plus de duels tire le classement de son côté.

**Résultat attendu**

- Goûts opposés (Léa préfère A à B, Léo B à A) : A et B ont à peu près le même Elo, même si Léa a fait bien plus de duels.
- Une personne qui n'a fait que 2 ou 3 duels ne bouleverse pas les titres que d'autres ont déjà bien jugés.
- Beaucoup de personnes avec très peu de duels chacune donnent un classement étalé, pas des titres collés à 800.
- Un titre nettement au-dessus des autres garde son avance réelle.
- Une personne seule n'y perd rien : son classement continue de se préciser avec ses duels.

**Méthode**

1. Modèle de Bradley-Terry : chercher les notes qui expliquent le mieux tous les duels. Même échelle que l'Elo
   (`1 / (1 + 10^((b - a) / 400))`), un nul compte pour une demi-victoire.
2. Poids d'un duel de la personne `u` entre `a` et `b` : `min(1, 5 / racine(n(u,a) × n(u,b)))`, où `n(u,t)` est son nombre de
   duels sur le titre `t`. Le plafond est donc par personne et par titre.
3. Remettre les poids à l'échelle, pour que leur somme soit le nombre réel de duels. Seul le poids relatif des personnes
   change, pas la quantité d'information.
4. Rappel vers 800 : l'équivalent de 2 nuls contre un titre à 800, une fois par titre, pour tout le groupe. Sans lui, un
   titre qui a tout gagné partirait à l'infini.

**Erreurs à ne pas refaire**

- **Moyenne d'un Elo par personne.** Un premier duel déplace un titre de 32 points au plus : si chacun n'a jugé un titre
  qu'une fois, la moyenne reste entre 768 et 832, même avec 100 personnes. Ne pas compter les titres non jugés ne suffit pas.
- **Rappel vers 800 par personne.** C'est le même écrasement. Il s'applique une fois, au total des duels.
- **Écart-type imposé à la playlist.** Il efface l'avance réelle d'un titre, et étale un album homogène sans raison.
- **Seulement baisser le facteur K des plus actifs.** Le résultat dépendrait encore de l'ordre des duels.
- **Plafond sans l'étape 3.** Une personne seule atteint le plafond et son classement n'avance plus : un titre qui vaut 400
  points de plus reste vers 240 après 100 comme après 300 duels, contre 365 puis 389 avec l'étape 3.

**Mesures** (12 titres, duels au hasard, sans nuls). Avance trouvée pour un titre qui vaut 400 points de plus que les
autres, 3 duels par personne, mêmes goûts :

| Personnes | Elo actuel | Moyenne d'un Elo par personne | Calcul commun |
|---|---|---|---|
| 5 | 63 | 32 | 158 |
| 20 | 155 | 34 | 316 |
| 100 | 310 | 36 | 388 |

Goûts opposés : corrélation du classement avec les goûts du plus actif (0 = équilibre, 1 = lui seul compte) :

| Duels | Elo actuel | Calcul commun |
|---|---|---|
| 300 contre 60 | 0,87 | 0,06 |
| 200 contre 20 | 0,90 | 0,40 |
| 200 contre 3 | 0,92 | 0,87 |

**À trancher ou à vérifier avant de coder**

- L'étape 3 rend un nouveau venu plus remuant : face à 200 duels, 3 duels opposés déplacent un titre de 149 points au plus
  en moyenne, contre 86 sans elle. Chercher un réglage qui garde les deux qualités.
- Les valeurs 5 et 2 sont des premiers essais. Les régler avec le vrai matchmaking, des goûts variés, de grandes playlists, et
  juger surtout les premiers duels.
- L'influence d'une personne sur les titres qu'elle n'a pas jugés : elle n'en a pas directement, rien n'est décidé de plus.
- L'affichage : après un duel, d'autres titres que les deux du duel bougent aussi.
- Le temps de calcul après chaque duel sur une grande playlist (viser 50 000 duels). Repartir des notes précédentes aide.

**Ce que cela touche**

- Le calcul est une fonction pure de `services/`, sans base de données, et donne le même résultat quel que soit l'ordre.
- `matchup_service.submit_result` ne verrouille que les deux titres du duel : toutes les notes changent, donc verrouiller la
  playlist, sinon deux réponses simultanées s'écrasent.
- `comparison.rating_*_before/after` ne suffit plus à reconstruire les courbes (« Historique d'une playlist » ci-dessous) :
  décider ce que ces colonnes veulent dire.
- `comparison.user_id` est vide pour les comptes supprimés : ne pas regrouper tous ces duels comme une seule personne.
- Garder dans le calcul les duels des titres retirés, qui renseignent sur les autres.
- `elo_rating >= 0` est une contrainte de la base : vérifier les cas extrêmes.
- Les playlists existantes : recalculer leurs notes depuis l'historique, les classements affichés changeront.
- Le facteur K disparaît. La phase de placement reste utile au matchmaking.
- À mettre à jour : `ranking-rules.md`, `social-rules.md` (« with the same weight »), et un ADR.

**Point de départ** : la branche `claude/duel-selection-algorithm-005492` contient déjà un Bradley-Terry et des simulations
(`backend/simulations/`), pour une seule personne et sans plafond. Elle conclut aussi qu'il classe mieux que l'Elo dès les
premiers duels. Ajouter plusieurs personnes à ces simulations, et ne faire qu'un seul changement pour les deux besoins.

**Tests à écrire** : chaque résultat attendu ci-dessus, l'indépendance à l'ordre des duels, et une personne seule à 100 puis
300 duels.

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

## Simulation
Simulation python pour estimer le nombre moyen de versus nécessaires pour être proche à environ 5/10% des élos cibles,
Pour ce faire il faut faire commencer tous les tracks a 800 elo et leur attribuer au préalable un elo réel caché généré selon une distribution normale réaliste
Esuite il faudra tester le nombre moyen de versus pour atteindre la convergence approximative en faisant varier :
- le matchmaking : random vs. optimisé avec un ou plusieurs des 4 concepts principaux décrits dans la doc
- le nombre de tracks dans la playlist
- la distrubtion des élos réels cachés : entre 400 et 1600 elo ou bien entre 10 et 3200 ?

## Exportation des playlists back to Deezer

Demande l'OAuth Deezer, retiré pour l'instant ([ADR-001](adr/001-OAuth_removal.md)).

## Base de données

- **Supprimer `playlist.updated_at` dans la prochaine migration** : rien ne la lit. `created_at` et `synced_at` restent
  utiles. Retirer aussi la colonne du modèle, de `test_playlist_dates` et de la documentation du schéma.

## Idées

- annuler le dernier duel
- raccourcis clavier configurables
