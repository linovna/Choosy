import type { French } from "../i18n";

/** Links, challenges, answers. How to write them: docs/french.md. */
export const invites: French = {
  // What one sends to a friend, with a link after it.
  "I ranked {title}. Would you agree?": "J'ai classé {title}. Tu ferais pareil ?",
  "I ranked {title} by {artist}. Would you agree?": "J'ai classé {title} de {artist}. Tu ferais pareil ?",
  "We ranked {title}. Would you agree?": "On a classé {title}. Tu ferais pareil ?",
  "I rank music on Choosy. Do we hear the same thing?": "Je classe ma musique sur Choosy. Tu crois qu'on a les mêmes goûts ?",

  // Sending it.
  Share: "Partager",
  "Your friends rank the same music, then you see how much you agree. It takes an account, so that your ranking is still there when they answer.":
    "Tes amis classent la même musique, puis vous comparez. Il faut un compte, pour que ton classement soit encore là quand ils répondent.",
  "Copy the link": "Copier le lien",
  "The link could not be copied: {url}": "Impossible de copier le lien : {url}",
  "Challenge someone else": "Défier quelqu'un d'autre",
  "Your top as an image": "Ton top en image",
  "Your result as an image": "Ton résultat en image",
  "Play a few duels first, so that there is something to show.": "Fais d'abord quelques duels, pour avoir quelque chose à montrer.",

  // Asking a friend.
  Ask: "Proposer",
  Asked: "Proposé",
  "Ask {name} to rank {title}": "Proposer à {name} de classer {title}",
  "Take it back": "Annuler",
  "Take back what you asked {name}": "Annuler ce que tu proposes à {name}",
  "{name} asks you": "{name} te le propose",
  "{name} asks you to rank it, then you see how much you agree.": "{name} attend ton classement. Ensuite, vous comparez.",

  // Where a link leads.
  "Do we hear the same thing?": "On entend la même chose ?",
  "{name} ranked {title}. Pick your favourites two songs at a time, then see how much you agree.": "{name} a classé {title}. À toi : choisis entre deux titres à chaque fois, puis vois si vous êtes d'accord.",
  "{name} ranked {title} by {artist}. Pick your favourites two songs at a time, then see how much you agree.":
    "{name} a classé {title} de {artist}. À toi : choisis entre deux titres à chaque fois, puis vois si vous êtes d'accord.",
  "Pick your favourites two songs at a time, then see how much you agree.": "Choisis entre deux titres à chaque fois, puis vois si vous êtes d'accord.",
  "You ranked {title} too.": "Toi aussi, tu as classé {title}.",
  "See how much you agree": "Voir le résultat",
  "A few more duels": "Encore quelques duels",
  "Then you see how much you agree with {name}.": "Ensuite, tu verras si tu es d'accord avec {name}.",
  "{name} is ranking it again": "{name} refait son classement",
  "Come back to this link once they are done, to see how much you agree.": "Reviens sur ce lien quand ce sera fini, pour voir si vous êtes d'accord.",
  "Your result is ready": "Ton résultat est prêt",
  "What does {name} call you?": "Comment {name} t'appelle ?",
  "This link leads nowhere": "Ce lien ne mène nulle part",
  "This link no longer leads anywhere": "Ce lien ne mène plus nulle part",
  "The ranking it was about is gone.": "Le classement n'existe plus.",
  "The ranking behind it is gone. You can still rank the same music.": "Le classement n'existe plus. Tu peux quand même classer la même musique.",
  "Discover Choosy": "Découvrir Choosy",
  "This did not work": "Ça n'a pas marché",
  "Opening the link": "On ouvre le lien",
  "It is open": "C'est ouvert",
  "Open it again": "Rouvrir",
  "Nothing to rank there": "Rien à classer ici",
  "Choosy opens the albums and the playlists of Deezer.": "Choosy ouvre les albums et les playlists de Deezer.",

  // How much we agree.
  "{n}% the same": "D'accord à {n} %",
  "{share} the same": "D'accord à {share}",
  "the same, on {title}": "d'accord, sur {title}",
  "With {name}, on {title}.": "Avec {name}, sur {title}.",
  "It is too early to compare: a few more duels are needed.": "C'est trop tôt pour comparer : il faut encore quelques duels.",
  "Your top 3": "Ton top 3",
  "{name}'s top 3": "Le top 3 de {name}",
  "Compare our rankings": "Comparer nos classements",
  "Be friends with {name}": "Ajouter {name}",
  "You and {name} are friends": "{name} est dans tes amis",
  "See everything": "Tout voir",
  "With a free account, which keeps your ranking.": "Avec un compte gratuit, qui garde ton classement.",
  "A free account shows every song, and keeps your ranking.": "Un compte gratuit montre tous les titres, et garde ton classement.",
  "{n} people ranked it. A free account shows every song, and keeps your ranking.": [
    "{n} personne l'a classé. Un compte gratuit montre tous les titres, et garde ton classement.",
    "{n} personnes l'ont classé. Un compte gratuit montre tous les titres, et garde ton classement.",
  ],
  "Every song, side by side": "Tous les titres, côte à côte",
  "The songs you both love, and every place you disagree": "Les titres que vous adorez, et tous vos désaccords",
  "How much each one agrees with you, and the songs you all love": "Qui est d'accord avec toi, et vos préférés communs",
  "Ask another friend": "Proposer à quelqu'un d'autre",

  // All those who answered.
  "{name} answered": "{name} a répondu",
  "{n} friends answered": ["{n} ami a répondu", "{n} amis ont répondu"],
  "Who agrees with you?": "Qui est d'accord avec toi ?",
  "Who agrees on {title}": "Qui est d'accord sur {title}",
  "{name} agrees with you most": "Tu es surtout d'accord avec {name}",
  "{n} people ranked it": ["{n} personne l'a classé", "{n} personnes l'ont classé"],
  "{n} people ranked {title}.": ["{n} personne a classé {title}.", "{n} personnes ont classé {title}."],
  "{n} people ranked it, you included": ["{n} personne l'a classé, avec toi", "{n} personnes l'ont classé, avec toi"],
  "Nobody answered yet": "Pas encore de réponse",
  "See everyone": "Voir tout le monde",
  "From the closest to you": "Les plus proches d'abord",
  "The closest to you first": "Les plus proches d'abord",
  "Sent the link": "A envoyé le lien",
  "The closest two": "Les plus proches",
  "Your favourite together": "Votre préféré commun",
  "What divides you": "Ce qui vous divise",
  "Ask more friends": "Proposer à d'autres amis",

  "You also become friends.": "Vous devenez aussi amis.",
  "With an account, you also become friends.": "Avec un compte, vous devenez aussi amis.",
};
