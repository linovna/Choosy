const OPENS: Record<string, string> = { ")": "(", "]": "[" };

/** Where the brackets that end a text start. -1: it does not end with one. */
function lastBracket(text: string) {
  const end = text.at(-1) ?? "";
  const start = OPENS[end];
  let depth = 0;
  for (let i = text.length - 1; start && i >= 0; i--) {
    if (text[i] === end) depth++;
    else if (text[i] === start && --depth === 0) return i;
  }
  return -1;
}

/** The name of a song, and what follows it in brackets at the very end, "(feat. Someone)" or "[Live]", which is written smaller. */
export function partsOf(title: string): { name: string; more: string | null } {
  const whole = title.trim();
  let name = whole;
  for (;;) {
    const before = name.slice(0, Math.max(0, lastBracket(name))).trimEnd();
    // Nothing but brackets: they are its name.
    if (!before) break;
    name = before;
  }
  return { name, more: whole.slice(name.length).trim() || null };
}

/** In letters of an ordinary width. Generous: a word that does not fit is cut, one that has room to spare is not noticed. */
const lengthOf = (word: string) => [...word].reduce((sum, letter) => sum + (/[MW]/.test(letter) ? 1.7 : /[mw]/.test(letter) ? 1.6 : /[ijl.,'’!]/.test(letter) ? 0.55 : /[frt]/.test(letter) ? 0.75 : letter === letter.toLowerCase() ? 1.05 : 1.35), 0);
const SPACE = 0.5;

/** The part of a card that a title may take across: it goes over the side of the other song. */
export const TITLE_ROOM = 0.74;
/** That of the widget, where each title stays on its side. */
const SIDE_ROOM = 0.55;
/** The width of an ordinary letter, for a size of 1. */
const LETTER = (SIDE_ROOM * 355) / 330;

/** How large a name is on a card of 1: as much as its longest word allows. */
export const lettersOf = (name: string, room = SIDE_ROOM) => Math.min(46, (330 * room) / SIDE_ROOM / Math.max(...name.split(/[ /]/).map(lengthOf)), name.length > 24 ? 30 : 44) / 355;

/** How many lines a text takes, in a room given in ordinary letters. A line may end after a "/", as after a word. */
function linesOf(text: string, across: number) {
  let lines = 1;
  let at = 0;
  for (const word of text.replaceAll("/", "/ ").split(" ").map(lengthOf)) {
    const end = at === 0 ? word : at + SPACE + word;
    // Rounding must not send to the next line a word whose size was chosen for it to fit.
    if (at > 0 && end > across + 0.001) [lines, at] = [lines + 1, word];
    else at = end;
  }
  return lines;
}

/** The height of a line, for a size of 1: that of the name, and of what is in brackets. */
export const LINE = { name: 1.04, more: 1.15 };
/** Between them. */
export const PARTS_GAP = 4;
const MOST_LINES = { name: 4, more: 2 };
/** What is in brackets, at its smallest and at its largest. Never larger than the name, which has to shrink on a small card. */
const MORE = { least: 16, most: 22 };
const LEAST = 12;

export interface TitleDrawn {
  name: string;
  more: string | null;
  /** The size of the letters, in points. */
  size: number;
  moreSize: number;
  /** How many lines each may take. */
  lines: number;
  moreLines: number;
}

const moreSizeFor = (size: number) => Math.max(Math.min(MORE.least, size), Math.min(MORE.most, size / 2));
export const heightOf = ({ more, size, moreSize, lines, moreLines }: TitleDrawn) => lines * size * LINE.name + (more ? PARTS_GAP + moreLines * moreSize * LINE.more : 0);

/** The two titles of a duel on a square card. `taken`: the height, in points, that they leave to the rest. Together they never need more than what is left. */
export function drawTitles(titles: [string, string], card: number, taken: number): [TitleDrawn, TitleDrawn] {
  const across = (size: number) => (card * TITLE_ROOM) / (size * LETTER);
  const draw = ({ name, more }: Pick<TitleDrawn, "name" | "more">, size: number, moreMost = MOST_LINES.more): TitleDrawn => {
    let moreSize = moreSizeFor(size);
    while (more && moreSize > MORE.least && linesOf(more, across(moreSize)) > moreMost) moreSize = Math.max(MORE.least, moreSize - 1);
    return { name, more, size, moreSize, lines: Math.min(MOST_LINES.name, linesOf(name, across(size))), moreLines: more ? Math.min(moreMost, linesOf(more, across(moreSize))) : 0 };
  };
  const first = (title: string) => {
    const parts = partsOf(title);
    const most = lettersOf(parts.name, TITLE_ROOM) * card;
    let size = most;
    while (size > most * 0.6 && linesOf(parts.name, across(size)) > MOST_LINES.name) size -= 1;
    return draw(parts, size);
  };
  const drawn: [TitleDrawn, TitleDrawn] = [first(titles[0]), first(titles[1])];
  const whole = drawn.map(({ size }) => size);
  // The taller one gives way: smaller letters first, then less of what is in brackets, then less of the name.
  while (heightOf(drawn[0]) + heightOf(drawn[1]) > card - taken) {
    const i = heightOf(drawn[0]) >= heightOf(drawn[1]) ? 0 : 1;
    const { size, lines, moreLines } = drawn[i];
    if (size > LEAST && (size > whole[i]! * 0.7 || moreLines < 2)) drawn[i] = draw(drawn[i], Math.max(LEAST, size * 0.95), moreLines);
    else if (moreLines > 1) drawn[i] = { ...drawn[i], moreLines: 1 };
    else if (lines > 1) drawn[i] = { ...drawn[i], lines: lines - 1 };
    else if (moreLines > 0) drawn[i] = { ...drawn[i], more: null, moreLines: 0 };
    else break;
  }
  return drawn;
}
