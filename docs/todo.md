## Classement : la suite

Le système étudié dans [`ranking/`](ranking/README.md) est en place ([règles](ranking-rules.md)). Reste :

- **si le volume arrive** : un classement général limité aux albums que des duels relient
- les mesures que seuls de vrais comptes peuvent donner, et les choix de produit encore ouverts :
  [liste](ranking/README.md#what-is-still-open). L'extrait entendu en premier et le côté sont déjà enregistrés.

## Ambition : l'IMDb de la musique

Devenir la référence que l'on consulte pour savoir quelle musique est populaire, à quel point, et pour comparer des
titres entre eux. Aujourd'hui, la [vision](product-vision.md) s'arrête au goût de chacun et de ses amis : la mettre à jour
quand ce cap sera cadré.

## Application mobile

Sur iPhone d'abord, puis sur Android : le [plan](mobile-plan.md), étape par étape.

## Dimension sociale

Ce qui existe est dans [`social-rules.md`](social-rules.md). La suite, à cadrer :

- **Le goût de chacun dans une playlist partagée.** Le calcul le trouve déjà
  (`rating_service.py`), mais ne garde que le classement commun.

## Donner envie de revenir

Deux idées de Lino, à cadrer :

- **Le récap de l'année** : ce que chacun a classé et préféré dans l'année, à la façon du Wrapped de Spotify.
- **S'inspirer de Duolingo** pour faire revenir et rendre l'application addictive : étudier ce qui marche chez eux (série de
  jours, objectif du jour, rappels) et choisir ce qui convient à Choosy.

## Interactions à ajouter

- **Enchaîner les duels rapidement.** Aujourd'hui, on ne peut pas : après chaque choix, la paire suivante attend une seconde, le
  temps de pouvoir dire « much better », puis encore une seconde si on le dit (`RESULT_MS` dans `result-pause.ts`, `use-duel.ts`).
  Celui qui sait déjà ce qu'il préfère doit pouvoir passer à la suite sans attendre, et « much better » rester facile à dire.
- **Duel sur téléphone, choisir ce que l'on écoute** : poser le doigt et le décaler à peine vers la droite lance l'extrait de
  droite, à peine vers la gauche celui de gauche. L'extrait reste tant que le doigt est maintenu de ce côté, et change
  dès qu'il passe de l'autre. Ce petit décalage ne vote pas : seul un swipe plus franc choisit le titre.

## Mise en ligne de la démo

Hébergée sur Vercel et Neon ([ADR-009](adr/009-vercel-and-neon.md)). Il reste à :

- **vérifier l'aperçu des liens de partage** une fois en ligne : envoyer un lien sur WhatsApp, Instagram et Messages
- **surveiller Deezer** : il compte son quota par adresse IP, et celles de Vercel sont partagées
- **sauvegarder la base**
- lancer les tests PostgreSQL dans la CI

Restes de l'audit du 15 décembre 2026 :

- choisir comme couverture celle d'un des titres : l'API l'accepte, pas l'interface
- la reprise d'un extrait mis en pause pendant son chargement
- pendant un duel (`use-duel.ts`) : une paire chargée après avoir quitté la page réapparaît à la visite suivante, et si l'un des
  deux titres vient d'être retiré (404), la même paire reste à l'écran au lieu d'être remplacée
- tester le formulaire de couverture, côté interface

Restes de l'optimisation du 16 décembre 2026 :

- répondre à un duel pendant que sa playlist est supprimée peut finir en erreur 500 : les deux se bloquent dans la base
- le ménage de la base (`cleanup_service.py`) se fait à l'arrivée d'un invité : si la démo est coupée, prévoir une tâche planifiée

Restes de la relecture du code du 16 décembre 2026, à faire après le nouveau système de classement, qui touche les mêmes fichiers :

- `playlist_service.py` : sortir l'import et la mise à jour depuis Deezer dans leur propre fichier
- `pages/duel.tsx` : sortir les raccourcis et le choix des extraits
- les tests du backend s'importent des outils entre eux : les mettre dans un fichier commun

## Quand l'application aura plus d'utilisateurs

Rien à faire avant que la base approche la limite de l'offre de Neon. Estimation du 16 décembre 2026 : 400 Mo pour 1 000 personnes
qui ont chacune joué 1 000 duels et classé 800 titres, soit 0,4 Mo par personne. Un duel prend environ 190 octets, index compris,
et les duels font près de la moitié du total.

- **vérifier que les genres ne forment pas des îlots**, avant de construire un classement général : deux albums ne se comparent que si des
  duels les relient, dans une playlist qui les mélange ou dans une finale. À mesurer : la part des albums reliés entre eux, et celle des
  personnes qui ont une playlist de plusieurs genres. En simulation, avec 1 000 personnes et sans finale, 10 % d'entre elles donnent 83 % des paires de
  genres différents dans le bon ordre, 20 % en donnent 87 %, et aucune 68 %. Si les liens manquent : des duels entre deux sources, écartés du mix pour
  l'instant parce qu'ils n'y feraient avancer aucun classement
- **planifier l'apprentissage des goûts** (`scripts/learn_tastes.py`) avant 2 000 personnes : au-delà, la [carte des
  goûts](ranking/vectors.md#cost-and-limits) ne se renouvelle plus toute seule. Vercel Schedules est à étudier
- **chercher une personne par son nom** : 65 ms à 10 000 personnes, 0,5 s à 100 000. Un index de trigrammes (`pg_trgm`) à étudier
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
| Liens envoyés, réponses, comptes créés par un lien | déjà là : `python -m scripts.invite_figures` |

Il sert aussi à **régler les mots de passe oubliés** (voir « Emails ») et à **lire les signalements** : pour l'instant, `python -m scripts.reports`.

Ce qu'il faut savoir de Web Analytics :

- Le portail lit ses chiffres par [son API](https://vercel.com/docs/analytics/web-analytics-api), depuis le backend seulement :
  elle demande un jeton Vercel, qui ne doit jamais arriver dans le navigateur.
- Le forfait gratuit garde **un mois**. Pour une courbe plus longue, copier chaque jour le total de la veille dans notre base.
- Il s'arrête à 50 000 pages vues par mois, et n'a pas d'événements personnalisés : duels et inscriptions se comptent chez nous.
- Un visiteur est oublié après 24 heures : additionner les jours compte plusieurs fois ceux qui reviennent.
- Les pages sont comptées sans pseudo ni numéro (`frontend/src/lib/page-pattern.ts`) : on ne sait pas qui a vu quoi.

## Exportation des playlists back to Deezer

Demande l'OAuth Deezer, retiré pour l'instant ([ADR-001](adr/001-OAuth_removal.md)).

## Idées

- raccourcis clavier configurables
