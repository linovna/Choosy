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

### Ce que l'app a, et pas encore le site

Du plus utile au moins utile :

- demander à un ami de classer un album ou une playlist, et voir toutes les demandes reçues, pas seulement la dernière ;
- comparer deux classements au choix : un ami, « Friends », tout le monde ;
- la fiche d'une chanson : la place que chacun lui donne, et l'écouter sur Deezer ;
- chercher une chanson dans toute sa musique, avec sa place ;
- la liste des amis : trier par goûts les plus différents, musique en commun ou plus beaux records, et une phrase sur chacun ;
- le classement « Friends » d'un album que l'on ne classe pas ;
- défier depuis la page des amis quelqu'un qui n'est pas sur Choosy ;
- une seule recherche pour les albums, les personnes et sa musique, avec les dernières recherches ;
- voir la liste entière se réordonner en remontant le temps ;
- « Your clearest favourite » sur l'accueil, son favori à côté de celui de tous sur l'album de la semaine ;
- mon classement en pointillés sur la courbe « Track by track » d'un ami, et cette courbe pour tout le monde ;
- filtrer sa musique par record, recommencer un classement de zéro, cacher les notes, envoyer sa page, « First place at stake »
  pendant un duel, les skins d'un ami que l'on n'a pas en premier ;
- se connecter avec Apple, une fois la clé créée chez Apple.

## Dimension sociale

Ce qui existe est dans [`social-rules.md`](social-rules.md). La suite, à cadrer :

- **Des groupes ?** Le classement commun compte tous les amis de celui qui regarde : il diffère donc d'une personne à l'autre. À se
  redemander à l'usage : des groupes aux membres choisis (« Les colocs »), avec le même résultat pour tous, seraient-ils utiles ?

## Donner envie de revenir

Deux idées de Lino, à cadrer :

- **Le récap de l'année** : ce que chacun a classé et préféré dans l'année, à la façon du Wrapped de Spotify.
- **S'inspirer de Duolingo** pour faire revenir et rendre l'application addictive : étudier ce qui marche chez eux (série de
  jours, objectif du jour, rappels) et choisir ce qui convient à Choosy.

## Interactions à ajouter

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

Sur le site et dans l'app. Il faut d'abord un **nom de domaine**, que Lino n'a pas encore : une adresse en `vercel.app` ne permet pas d'envoyer des emails.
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

- **écrire à Deezer** pour demander ce qui est accepté, quand Lino jugera le prototype terminé. L'App Store attend leur réponse
- sinon, étudier le widget officiel pour l'écoute

## Interface d'administration

Elle existe : [ce qu'elle montre](pages.md#admin). Il reste :

- **régler les mots de passe oubliés** depuis la page, en attendant les emails (voir « Emails ») : à décider par Lino, car celui qui
  peut changer un mot de passe peut entrer dans un compte
- **garder les visites plus d'un mois** : le forfait gratuit de Vercel les oublie ensuite. Copier chaque jour le total de la veille dans notre
  base. Un visiteur est oublié après 24 heures : additionner les jours compte plusieurs fois ceux qui reviennent
- **prévenir l'administrateur** d'un nouveau signalement par email, une fois les emails en place : pour l'instant, il faut ouvrir la page

## Exportation des playlists back to Deezer

Demande l'OAuth Deezer, retiré pour l'instant ([ADR-001](adr/001-OAuth_removal.md)).

## Idées

- raccourcis clavier configurables
