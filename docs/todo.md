## Ambition : l'IMDb de la musique

Devenir la référence que l'on consulte pour savoir quelle musique est populaire, à quel point, et pour comparer des
titres entre eux. Aujourd'hui, la [vision](product-vision.md) s'arrête au goût de chacun et de ses amis : la mettre à jour
quand ce cap sera cadré.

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

## Interactions à ajouter

- **Duel sur téléphone, choisir ce que l'on écoute** : poser le doigt et le décaler à peine vers la droite lance l'extrait de
  droite, à peine vers la gauche celui de gauche. L'extrait reste tant que le doigt est maintenu de ce côté, et change
  dès qu'il passe de l'autre. Ce petit décalage ne vote pas : seul un swipe plus franc choisit le titre.

## Mise en ligne de la démo

La version de production est prête (`docker-compose.prod.yml`), pour un serveur à soi. Lino penche plutôt pour **Vercel
(site et API) avec Neon (base)**, gratuits à cette échelle. Ce choix change une règle de `CLAUDE.md` (« hosted platforms »)
et demande un ADR. Il faudrait :

- un `vercel.json` qui envoie `/api/*` à FastAPI et le reste au site, avec les en-têtes et le repli de `frontend/nginx.conf`
- l'adresse « pooled » de Neon dans `db/session.py`, et les migrations lancées depuis GitHub Actions, sur `main` seulement
- la limite des tentatives de connexion, aujourd'hui dans nginx
- **essayer d'abord quelques imports** : Deezer compte son quota par adresse IP, et celles de Vercel sont partagées

Dans tous les cas, avant d'ouvrir la démo, régler le point suivant et « Fragilités connues ».

## Fragilités connues

Relevées par l'audit du 15 décembre 2026 et toujours présentes. Le choix des duels, aussi signalé, est traité à part.

Avant la démo :

- **Deezer lent bloque tout** : chaque requête garde sa connexion à la base pendant qu'elle attend Deezer. La libérer avant
  l'appel, limiter les imports simultanés, abandonner plus vite.
- **Réponse vide de Deezer** : recommencer une playlist efface alors l'ancien classement. Refuser un import sans titre.
- **Limite de requêtes** (`frontend/nginx.conf`) : elle compte aussi la simple visite de l'accueil, et le bouton de démo peut
  disparaître.
- **Exploitation** : sauvegarder la base, et écrire dans les logs la cause d'un import échoué.

Ensuite :

- **Validation** : une erreur 422 renvoie le mot de passe saisi ; un pseudo fait d'espaces est accepté.
- **Inscriptions simultanées** avec la même adresse : erreur 500 au lieu de « déjà pris ».
- **Note négative** : la base la refuse, donc un duel peut échouer sur une petite playlist classée très longtemps.
- **Compte** : on ne peut pas changer son mot de passe.
- **Dépendances Python** : leurs versions ne sont pas figées.

## Emails : mot de passe oublié et vérification de l'adresse

Pour plus tard : il faut d'abord un **nom de domaine**, car une adresse en `vercel.app` ne permet pas d'envoyer des emails.
Il faut aussi un service d'envoi (Resend est proposé, quotas à vérifier). Il recevra les adresses des utilisateurs : demander
l'accord de Lino avant de le brancher.

- **Mot de passe oublié**, à faire en premier : un lien à usage unique, valable 30 minutes, puis une page pour choisir le
  nouveau mot de passe. La réponse est la même que le compte existe ou non. Les anciennes sessions sont déconnectées, ce que
  les jetons actuels ne permettent pas.
- **Vérification de l'adresse** : un lien envoyé à l'inscription, à la conversion d'un compte invité et à chaque changement
  d'adresse, avec un bouton pour le renvoyer. Les comptes invités ne sont pas concernés.
- **À trancher** : laisser le compte utilisable avant la vérification, avec un rappel (proposé), ou le bloquer.
- **Limiter les envois** par compte, dans la base, pour que personne n'épuise le quota. La limite par visiteur dépend de
  l'hébergement : voir « Mise en ligne de la démo ».

## Conditions d'utilisation de Deezer

Les [conditions](https://developers.deezer.com/termsofuse) (27 octobre 2026)
n'autorisent l'écoute des extraits que par le widget Deezer (III.3) et interdisent toute copie locale du contenu (III.4).
L'application lit les extraits avec son propre lecteur, et garde titres, artistes et liens en base.

- demander à Deezer ce qui est accepté pour un projet personnel non commercial
- sinon, étudier le widget officiel pour l'écoute

## Portail d'administration

À terme, souhaité par Lino : une connexion réservée à l'administrateur. Il n'existe pas encore de rôle administrateur.

| À montrer | Source |
|---|---|
| Visites et visiteurs par jour, pages, pays, appareils, sites d'origine | Vercel Web Analytics |
| Personnes connectées au fil du temps | notre base, à compléter : elle ne garde que la dernière connexion (`last_login_at`) |
| Nombre de duels | notre base : `Comparison` date chaque duel répondu |

Il sert aussi à **régler les mots de passe oubliés** : voir « Emails ».

Ce qu'il faut savoir de Web Analytics :

- Le portail lit ses chiffres par [son API](https://vercel.com/docs/analytics/web-analytics-api), depuis le backend seulement :
  elle demande un jeton Vercel, qui ne doit jamais arriver dans le navigateur.
- Le forfait gratuit garde **un mois**. Pour une courbe plus longue, copier chaque jour le total de la veille dans notre base.
- Il s'arrête à 50 000 pages vues par mois, et n'a pas d'événements personnalisés : duels et inscriptions se comptent chez nous.
- Un visiteur est oublié après 24 heures : additionner les jours compte plusieurs fois ceux qui reviennent.
- Les pages sont comptées sans pseudo ni numéro (`frontend/src/lib/page-pattern.ts`) : on ne sait pas qui a vu quoi.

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

## Idées

- raccourcis clavier configurables
