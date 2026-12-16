## Nouveau système de classement

Objectif : un classement représentatif en très peu de duels, puis juste dans la durée. Le système recommandé, les
chiffres et ce qui a été écarté sont dans [`ranking/`](ranking/README.md) ; ici, seulement l'ordre de construction. Rien n'est
implémenté, et chaque étape est utilisable sans la suivante :

0. **Sans toucher au modèle** : le côté tiré au sort, le premier extrait joué enregistré, les duels équilibrés. L'appel
   unique par duel est [déjà là](ranking/building.md#what-is-already-light).
1. **Le réajustement** ([détail](ranking/ratings.md)) : Bradley-Terry par intervalles, dispersion ajustée par playlist, loi à queue
   lourde, un doute par note. Une réponse recalcule ses deux titres, toute la playlist est réajustée une fois par tour.
   Choix forts toujours disponibles, seuil ajusté par personne. La contrainte « note positive » doit partir.
2. **Le temps et les autres** ([détail](ranking/time-and-people.md)) : périodes d'un an avec un doute qui grandit, une voix par
   personne dans les playlists partagées, rareté d'un titre hors norme, « je ne connais pas », l'égalité lue comme un écart
   faible.
3. **Si le volume arrive** : remplacer la place moyenne du [classement commun d'un album](ranking-rules.md#common-ranking-of-an-album)
   par le modèle de l'étude, et un classement général limité aux albums que des duels relient.

À ne pas remettre à plus tard : garder chaque duel avec son auteur, sa date, ses deux titres et la façon dont il a été
posé. Il faudra un ADR, et retirer le `xfail` de `tests/test_convergence.py` quand l'appariement changera.

Les expériences à mener et les choix de produit encore ouverts sont listés dans
[`ranking/README.md`](ranking/README.md#what-is-still-open).

## Historique des notes

Un onglet de plus sur la page d'une playlist ou d'un album, à côté de « Ranking » et « Track by track » : l'évolution de la
note de chaque titre dans le temps.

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
duels de la playlist à la fois**, pour que celui qui fait le plus de duels ne tire pas le classement de son côté.

**Résultat attendu**

- Goûts opposés (Léa préfère A à B, Léo B à A) : A et B ont à peu près le même Elo, même si Léa a fait bien plus de duels.
- Une personne qui n'a fait que 2 ou 3 duels ne bouleverse pas les titres que d'autres ont déjà bien jugés.
- Beaucoup de personnes avec très peu de duels chacune donnent un classement étalé, pas des titres collés à 800.
- Un titre nettement au-dessus des autres garde son avance réelle.
- Une personne seule n'y perd rien : son classement continue de se préciser avec ses duels.

**Méthode retenue au départ : des poids plafonnés**

Comparée depuis à d'autres ([`ranking/time-and-people.md`](ranking/time-and-people.md#several-people-one-ranking)). L'étude
recommande plutôt **une voix par personne** : un peu moins d'équilibre entre deux goûts opposés, mais un nouveau venu
bouscule deux fois moins le classement, et rien n'est perdu quand tout le monde est d'accord. **À trancher par Lino.**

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

**Mesures des poids plafonnés** (12 titres, duels au hasard, sans nuls). Avance trouvée pour un titre qui vaut 400 points de
plus que les autres, 3 duels par personne, mêmes goûts : 158 points à 5 personnes, 316 à 20, 388 à 100. La moyenne d'un Elo
par personne reste à 32, 34 et 36. Goûts opposés, corrélation du classement avec les goûts du plus actif (0 = équilibre,
1 = lui seul compte) : 0,06 pour 300 duels contre 60, 0,40 pour 200 contre 20, 0,87 pour 200 contre 3. L'étude mesure la
part des goûts, pas la corrélation : ne pas mélanger les deux séries.

**À trancher ou à vérifier avant de coder**

- L'étape 3 rend un nouveau venu plus remuant : face à 200 duels, 3 duels opposés déplacent un titre de 149 points au plus
  en moyenne, contre 86 sans elle. Chercher un réglage qui garde les deux qualités.
- Les valeurs 5 et 2 sont des premiers essais. Les régler avec le vrai matchmaking, des goûts variés, de grandes playlists, et
  juger surtout les premiers duels.
- L'influence d'une personne sur les titres qu'elle n'a pas jugés : elle n'en a pas directement, rien n'est décidé de plus.
- L'affichage : après un duel, d'autres titres que les deux du duel bougent aussi.
- Le temps de calcul sur une grande playlist (viser 50 000 duels) : mesuré dans [`ranking/building.md`](ranking/building.md#the-calculation).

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

**Point de départ** : `backend/simulations/product.py` (`group`) joue ces cas avec les quatre méthodes. Ne faire qu'un seul
changement pour ce besoin et pour l'étape 1 du nouveau système.

**Tests à écrire** : chaque résultat attendu ci-dessus, l'indépendance à l'ordre des duels, et une personne seule à 100 puis
300 duels.

## Interactions à ajouter

- **Duel sur téléphone, choisir ce que l'on écoute** : poser le doigt et le décaler à peine vers la droite lance l'extrait de
  droite, à peine vers la gauche celui de gauche. L'extrait reste tant que le doigt est maintenu de ce côté, et change
  dès qu'il passe de l'autre. Ce petit décalage ne vote pas : seul un swipe plus franc choisit le titre.

## Mise en ligne de la démo

Hébergée sur Vercel et Neon ([ADR-009](adr/009-vercel-and-neon.md)). Il reste à :

- **surveiller Deezer** : il compte son quota par adresse IP, et celles de Vercel sont partagées
- **sauvegarder la base**
- lancer les tests PostgreSQL dans la CI

Restes de l'audit du 15 décembre 2026 :

- choisir comme couverture celle d'un des titres : l'API l'accepte, pas l'interface
- la reprise d'un extrait mis en pause pendant son chargement
- le double clic sur « retirer un titre » : sans confirmation, il peut en retirer deux
- pendant un duel (`use-duel.ts`) : une paire chargée après avoir quitté la page réapparaît à la visite suivante, et si l'un des
  deux titres vient d'être retiré (404), la même paire reste à l'écran au lieu d'être remplacée
- tester les formulaires de mot de passe et de couverture, côté interface

Restes de l'optimisation du 16 décembre 2026 :

- répondre à un duel pendant que sa playlist est supprimée peut finir en erreur 500 : les deux se bloquent dans la base
- le ménage de la base (`cleanup_service.py`) se fait à l'arrivée d'un invité : si la démo est coupée, prévoir une tâche planifiée

Restes de la relecture du code du 16 décembre 2026, à faire après le nouveau système de classement, qui touche les mêmes fichiers :

- `playlist_service.py` : sortir l'import et la mise à jour depuis Deezer dans leur propre fichier
- `pages/duel.tsx` : sortir le clavier et le contrôle des extraits
- les tests du backend s'importent des outils entre eux : les mettre dans un fichier commun

## Quand l'application aura plus d'utilisateurs

Rien à faire avant que la base approche la limite de l'offre de Neon. Estimation du 16 décembre 2026 : 400 Mo pour 1 000 personnes
qui ont chacune joué 1 000 duels et classé 800 titres, soit 0,4 Mo par personne. Un duel prend environ 190 octets, index compris,
et les duels font près de la moitié du total.

- **comptes inactifs** : décider s'il faut les supprimer, après combien de temps et avec quel avertissement. Rien ne le fait
- **alléger un duel** : quatre notes sont gardées par duel (`rating_*_before/after`). À revoir avec l'étape 1 du nouveau système,
  qui change déjà leur sens. Ne pas supprimer de duels : le nouveau calcul en a besoin
- **alléger un titre** : le lien de l'extrait fait plus de la moitié de sa taille, et il expire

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
  l'hébergement : voir `rate_limit_service.py`.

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

## Exportation des playlists back to Deezer

Demande l'OAuth Deezer, retiré pour l'instant ([ADR-001](adr/001-OAuth_removal.md)).

## Idées

- raccourcis clavier configurables
