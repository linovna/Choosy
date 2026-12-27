/** In letters of an ordinary width. Generous: a word that does not fit is cut, one that has room to spare is not noticed. */
const lengthOf = (word: string) => [...word].reduce((sum, letter) => sum + (/[MW]/.test(letter) ? 1.7 : /[mw]/.test(letter) ? 1.6 : /[ijl.,'’!]/.test(letter) ? 0.55 : /[frt]/.test(letter) ? 0.75 : letter === letter.toLowerCase() ? 1.05 : 1.35), 0);

/** How large a title is on a card of 1: as much as its longest word allows. */
export const lettersOf = (title: string) => Math.min(46, 330 / Math.max(...title.split(/[ /]/).map(lengthOf)), title.length > 24 ? 30 : 44) / 355;
