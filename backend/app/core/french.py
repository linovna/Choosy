"""The French of every sentence that the server writes, by its English one: docs/french.md, and `language.py`.

Typed with plain spaces and apostrophes. `tests/test_french.py` fails when one is missing, or no longer said."""

FRENCH = {
    # --- what is sent is not right ---
    "Validation error": "Quelque chose n'est pas valide",
    "Invalid value": "Cette valeur n'est pas valide",
    "The {what} has an invisible character": "Le {what} contient un caractère invisible",
    "The {what} needs 1 to {n} characters": "Il faut de 1 à {n} caractères pour le {what}",
    "name": "nom",
    "title": "titre",
    "This name could hurt someone: choose another": "Ce nom pourrait blesser quelqu'un : choisis-en un autre",
    "This name is kept for the Choosy team: choose another": "Ce nom est réservé à l'équipe de Choosy : "
    "choisis-en un autre",
    "This title could hurt someone: choose another": "Ce titre pourrait blesser quelqu'un : choisis-en un autre",
    "This doesn't look like a username": "Ça ne ressemble pas à un pseudo",
    "The password needs 8 characters or more": "Il faut au moins 8 caractères pour le mot de passe",
    "The password is too long: 72 characters at most, fewer with accents": "Ce mot de passe est trop long : "
    "72 caractères au plus, moins avec des accents",
    "The password has an invalid character": "Un caractère du mot de passe n'est pas accepté",
    "Choose an image of Deezer": "Choisis une image de Deezer",
    "Nobody is asked to rank a person": "On ne propose à personne de classer quelqu'un",
    "This image is too heavy: {n} MB at most": "Cette image est trop lourde : {n} Mo au plus",
    "This image is too large": "Cette image est trop grande",
    "This file is not a JPEG, PNG or WebP image": "Ce fichier n'est pas une image JPEG, PNG ou WebP",
    # --- too many times ---
    "Too many attempts. Try again in a minute": "Trop d'essais. Réessaie dans une minute",
    "Too many attempts. Try again in an hour": "Trop d'essais. Réessaie dans une heure",
    "You have reached the limit for today. Try again tomorrow": "Tu as atteint la limite du jour. Réessaie demain",
    "Too many attempts from your network. Try again in a minute": "Trop d'essais depuis ton réseau. "
    "Réessaie dans une minute",
    "Too many attempts from your network. Try again in an hour": "Trop d'essais depuis ton réseau. "
    "Réessaie dans une heure",
    "Your network has reached the limit for today. Try again tomorrow": "Ton réseau a atteint la limite du jour. "
    "Réessaie demain",
    "Many people are importing music right now. Try again in an hour": "Beaucoup de monde importe de la musique en ce "
    "moment. Réessaie dans une heure",
    "You played {n} duels today. Come back tomorrow": "Tu as joué {n} duels aujourd'hui. Reviens demain",
    # --- accounts ---
    "Not Found": "Introuvable",
    "Update Choosy to go on": "Mets Choosy à jour pour continuer",
    "Create an account to do this": "Crée un compte pour faire ça",
    "Could not validate credentials": "Ta session est terminée. Connecte-toi à nouveau",
    "Invalid credentials": "E-mail ou mot de passe incorrect",
    "Wrong password": "Mauvais mot de passe",
    "The current password is wrong": "Le mot de passe actuel n'est pas le bon",
    "Choose a password first": "Choisis d'abord un mot de passe",
    "Email already in use": "Cette adresse e-mail a déjà un compte",
    "{email} already has an account": "{email} a déjà un compte",
    "User not found": "Ce compte n'existe plus",
    "User is inactive": "Ce compte est suspendu",
    "This account is suspended": "Ce compte est suspendu",
    "This account is not a guest account": "Tu as déjà un compte",
    "Guest accounts can't be edited": "Crée un compte pour modifier ton profil",
    "You made this account with Apple: it opens in the iPhone app, with the Apple button. To sign in here too, choose "
    "a password there, in the settings.": "Tu as créé ce compte avec Apple : il s'ouvre dans l'app iPhone, avec le "
    "bouton Apple. Pour te connecter ici aussi, choisis-y un mot de passe, dans les réglages.",
    "Apple could not say who you are. Try again": "Apple n'a pas pu confirmer que c'est toi. Réessaie",
    "Apple does not answer. Try again, or use your email": "Apple ne répond pas. Réessaie, ou passe par ton e-mail",
    "Apple gave no address for you. Use your email instead": "Apple n'a pas donné ton adresse. "
    "Passe plutôt par ton e-mail",
    "Another Apple account opens the one with this address": "Un autre compte Apple ouvre déjà le compte de cette "
    "adresse",
    "This Apple account does not open this account": "Ce compte Apple n'ouvre pas ce compte",
    "The demo is not enabled": "La démo n'est pas ouverte",
    "Test account not found": "Compte de test introuvable",
    "Photo not found": "Photo introuvable",
    "This profile is private": "Ce profil est privé",
    "This profile does not exist": "Ce profil n'existe pas",
    # --- Deezer ---
    "Paste the Deezer link of a playlist or an album": "Colle le lien Deezer d'une playlist ou d'un album",
    "Paste the Deezer link of an album, a playlist or a profile": "Colle le lien Deezer d'un album, d'une playlist ou "
    "d'un profil",
    "Not found on Deezer, or not public": "Introuvable sur Deezer, ou pas public",
    "No Deezer profile yet": "Pas encore de profil Deezer",
    "This Deezer profile is private or does not exist. Make it public in the settings of Deezer, or paste the link of "
    "an album": "Ce profil Deezer est privé ou n'existe pas. Rends-le public dans les réglages de Deezer, ou colle le "
    "lien d'un album",
    "Deezer is receiving too many requests. Try again in a moment": "Deezer reçoit trop de demandes. "
    "Réessaie dans un instant",
    "Deezer gave an incomplete answer. Try again in a moment": "La réponse de Deezer est incomplète. "
    "Réessaie dans un instant",
    "Deezer did not answer": "Deezer n'a pas répondu",
    "Deezer API error": "Deezer a eu un problème",
    "Unexpected Deezer response": "Deezer a répondu quelque chose d'inattendu",
    "More than {n} tracks is too many": "Plus de {n} titres, c'est trop",
    "There is no track to rank in it": "Il n'y a aucun titre à classer dedans",
    "This import is already running. Try again in a moment": "Cet import est déjà en cours. Réessaie dans un instant",
    "Could not save the album": "L'album n'a pas pu être enregistré",
    "Could not save the playlist": "La playlist n'a pas pu être enregistrée",
    # Why a song was left out.
    "No audio preview on Deezer": "Pas d'extrait sur Deezer",
    "Not in Deezer's public catalog": "Pas dans le catalogue public de Deezer",
    "Duplicate in the list": "En double dans la liste",
    # --- rankings and duels ---
    "Playlist not found": "Playlist introuvable",
    "Cover not found": "Pochette introuvable",
    "An album has the same title and cover for everyone": "Un album a le même titre et la même pochette pour tout le "
    "monde",
    "Nobody has ranked this album yet": "Personne n'a encore classé cet album",
    "No preview for this track": "Pas d'extrait pour ce titre",
    "Not enough tracks to rank": "Pas assez de titres à classer",
    "Tracks must be distinct": "Il faut deux titres différents",
    "Track not found in playlist": "Ce titre n'est pas dans la playlist",
    "Track not found in your final": "Ce titre n'est pas dans ta finale",
    "Duel not found": "Duel introuvable",
    "Not the same duel": "Ce n'est pas le même duel",
    "Too late to undo: another duel was played since": "Trop tard pour annuler : un autre duel a été joué depuis",
    "Rank more albums to open your final": "Classe plus d'albums pour ouvrir ta finale",
    "Import an album to start a mix": "Importe un album pour commencer un mix",
    # --- friends, links, groups ---
    "That's you": "C'est toi",
    "This person is no longer on Choosy": "Cette personne n'est plus sur Choosy",
    "You are already friends": "Vous êtes déjà amis",
    "Friend not found": "Cette personne n'est pas dans tes amis",
    "Friend request not found": "Demande d'ami introuvable",
    "{n} people have not answered you yet. Wait, or take a request back": "{n} personnes ne t'ont pas encore répondu. "
    "Attends, ou retire une demande",
    "You can only ask your friends": "Tu ne peux proposer qu'à tes amis",
    "{name} already ranks it": "{name} le classe déjà",
    "Nobody asked you this": "Personne ne t'a proposé ça",
    "You already asked {name} for {n} rankings. Wait for an answer first": "Tu as déjà proposé {n} musiques à "
    "{name}. Attends d'abord une réponse",
    "{n} rankings are waiting for your friends. Wait for some answers first": "{n} classements attendent déjà tes "
    "amis. Attends d'abord quelques réponses",
    "Play 1 more duel first, so that there is something to compare": "Joue encore un duel, pour avoir quelque chose à "
    "comparer",
    "Play {n} more duels first, so that there is something to compare": "Joue encore {n} duels, pour avoir quelque "
    "chose à comparer",
    "This link doesn't lead anywhere any more": "Ce lien ne mène plus nulle part",
    "This link doesn't offer a friendship": "Ce lien ne propose pas de devenir amis",
    "You have not answered this link": "Tu n'as pas répondu à ce lien",
    "They have not answered this link": "Cette personne n'a pas répondu à ce lien",
    "Create an account to see everyone": "Crée un compte pour voir tout le monde",
    "This group doesn't exist any more": "Ce groupe n'existe plus",
    "Join the group first": "Rejoins d'abord le groupe",
    "Propose one album or one playlist": "Propose un album ou une playlist",
    "You can only invite your friends": "Tu ne peux inviter que tes amis",
    "Only a manager of the group can invite them": "C'est réservé aux responsables du groupe",
    "This group is full": "Ce groupe est complet",
    "You can't join this group": "Tu ne peux pas rejoindre ce groupe",
    "Leave the group instead": "Quitte plutôt le groupe",
    "A group needs at least one manager": "Un groupe a besoin d'au moins un responsable",
    "Only a manager of the group can do this": "C'est réservé aux responsables du groupe",
    "Only a member with an account can do this": "C'est réservé aux membres qui ont un compte",
    # Instead of a name.
    "Guest": "Invité",
    # --- what a phone is told: a title, then what follows it ---
    "{name}": "{name}",
    "{name} and 1 other": "{name} et 1 autre",
    "{name} and {n} others": "{name} et {n} autres",
    "wants to be your friend": "veut t'ajouter à ses amis",
    "want to be your friends": "veulent t'ajouter à leurs amis",
    "asks you to rank {title}": "te propose de classer {title}",
    "asks you for {n} rankings": "te propose {n} musiques à classer",
    "invites you to {group}": "t'invite dans {group}",
    "{name} answered": "{name} a répondu",
    "{name} and 1 other answered": "{name} et 1 autre ont répondu",
    "{name} and {n} others answered": "{name} et {n} autres ont répondu",
    "See how much you agree on {title}": "Découvre à quel point vous êtes d'accord sur {title}",
    "{name} ranked {title} too": "{name} a aussi classé {title}",
    "Do you agree?": "Tu es d'accord ?",
    "How close are you?": "Vos goûts se ressemblent ?",
    "Same favourite as yours?": "Le même préféré que toi ?",
    # --- what messages show of a link ---
    "Rank the songs you love, two at a time.": "Classe les titres que tu aimes, deux par deux.",
    "{name} ranked {title}. Would you agree?": "{name} a classé {title}. Tu es d'accord ?",
    "Pick your favourites two songs at a time, then see how alike your tastes are. No account needed.": "Choisis tes "
    "préférés, deux titres à la fois, puis vois si vos goûts se ressemblent. Pas besoin de compte.",
    "The cover of {title}": "La pochette de {title}",
    "Rank {title} with {group}": "Classe {title} avec {group}",
    "Join {group} on Choosy": "Rejoins {group} sur Choosy",
    "Pick your favourites two songs at a time: together, you make one ranking. No account needed.": "Choisis tes "
    "préférés, deux titres à la fois : ensemble, vous faites un seul classement. Pas besoin de compte.",
    # Three lines of twelve letters at most: it is drawn.
    "Do we hear\nthe same\nthing?": "On entend\nla même\nchose ?",
    # --- how the skins are earned ---
    "You haven't earned this skin yet": "Tu n'as pas encore gagné ce skin",
    "Not a day to plan": "Ce jour ne peut pas être planifié",
    "Not a skin of records": "Ce skin n'est pas pour les disques",
    "Connect your Deezer profile": "Connecte ton profil Deezer",
    "Design your own avatar": "Crée ton propre avatar",
    "Give an album or a playlist a cover of your choice": "Choisis toi-même la pochette d'un album ou d'une playlist",
    "Create a link to compare a ranking": "Crée un lien pour comparer un classement",
    "Earn a gold record": "Gagne un disque d'or",
    "Play 50 duels": "Joue 50 duels",
    "Make a friend": "Ajoute quelqu'un à tes amis",
    "Answer “Can't choose” 10 times": "Réponds « Impossible de choisir » 10 fois",
    "Earn gold on an album released in summer": "Gagne l'or avec un album sorti en été",
    "Earn gold on an album from before {year}": "Gagne l'or avec un album d'avant {year}",
    "Earn gold on an album where every song wins a duel": "Gagne l'or avec un album dont chaque titre remporte un duel",
    "Earn gold on 20 tracks or more": "Gagne l'or avec 20 titres ou plus",
    "Earn a platinum record": "Gagne un disque de platine",
    "Earn gold on something you rank with a friend": "Gagne l'or avec une musique qu'un ami classe aussi",
    "Play between 2 and 6 in the morning": "Joue entre 2 h et 6 h du matin",
    "Play 100 duels in a day": "Joue 100 duels en un jour",
    "Have a song win {n} duels without losing one": "Fais gagner {n} duels à un titre sans qu'il en perde un seul",
    "Earn a diamond record": "Gagne un disque de diamant",
    "Have a song beat one rated {n} points higher": "Fais gagner un titre contre un autre qui a {n} points de plus",
    "Earn gold on 3 albums by one artist": "Gagne l'or avec 3 albums du même artiste",
    "Earn gold on 3 albums of the same year": "Gagne l'or avec 3 albums de la même année",
    "Earn gold in 4 decades": "Gagne l'or dans 4 décennies",
    "Earn gold with 5 artists": "Gagne l'or avec 5 artistes",
    "Have the same favourite as a friend on a gold record": "Aie le même préféré qu'un ami sur un disque d'or",
    "Answer “Much better” 100 times": "Réponds « Bien mieux » 100 fois",
    "Make a “Friends” ranking with 5 friends": "Fais un classement « Amis » avec 5 amis",
    "Finish your final": "Termine ta finale",
    "Earn 3 diamond records": "Gagne 3 disques de diamant",
    "Make 5 friends": "Ajoute 5 amis",
    "Earn gold on 10 hours of music in all": "Gagne l'or avec 10 heures de musique en tout",
    "Play 1,000 duels": "Joue 1 000 duels",
    "Play on 30 different days": "Joue 30 jours différents",
    "Play 5,000 duels": "Joue 5 000 duels",
    "Earn 10 diamond records": "Gagne 10 disques de diamant",
    "Earn platinum on 5 albums by one artist": "Gagne le platine avec 5 albums du même artiste",
    "Earn gold on 10 albums of the 1970s": "Gagne l'or avec 10 albums des années 1970",
    "Share 3 favourites with 2 friends or more, on gold records": "Partage 3 préférés avec 2 amis ou plus, sur des "
    "disques d'or",
    "Play on 64 different days": "Joue 64 jours différents",
    "Earn gold on 33 albums": "Gagne l'or avec 33 albums",
    "Earn diamond in 7 decades": "Gagne le diamant dans 7 décennies",
}

# What the library that reads the requests says, by the name it gives to each problem.
OF_THE_LIBRARY = {
    # It only says it of an address.
    "value_error": "Cette adresse e-mail n'est pas valide",
    "string_too_short": "C'est trop court",
    "string_too_long": "C'est trop long : {max_length} caractères au plus",
}
