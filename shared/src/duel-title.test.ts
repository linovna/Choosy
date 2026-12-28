import { expect, test } from "vitest";
import { drawTitles, heightOf, partsOf, partsOfDuel } from "./duel-title";

test.each([
  ["Heroes (Remastered 2009)", "Heroes", "(Remastered 2009)"],
  ["Stan [Live]", "Stan", "[Live]"],
  ["Get Lucky (feat. Pharrell Williams)", "Get Lucky", "(feat. Pharrell Williams)"],
  ["The Christmas Song (Merry Christmas To You) (Remastered 1999)", "The Christmas Song", "(Merry Christmas To You) (Remastered 1999)"],
  ["Stay (feat. Someone (of a band)) [Live]", "Stay", "(feat. Someone (of a band)) [Live]"],
  // Only at the very end, and never all of the title.
  ["(I Can't Get No) Satisfaction", "(I Can't Get No) Satisfaction", null],
  ["(Intro)", "(Intro)", null],
  ["(Intro) (Live)", "(Intro)", "(Live)"],
  ["Smile :)", "Smile :)", null],
  ["Voyager", "Voyager", null],
])("%s", (title, name, more) => {
  expect(partsOf(title)).toEqual({ name, more });
});

test.each([
  // An aside goes, another way to hear the song stays, and so does what belongs to its name.
  ["Get Lucky (feat. Pharrell Williams)", "Heroes (Remastered 2009)", "Get Lucky", "Heroes"],
  ["Say Say Say (with Paul McCartney)", "Shallow (From \"A Star Is Born\" Soundtrack)", "Say Say Say", "Shallow"],
  ["Angie (Single Version)", "Rain (Stereo Single Version/ Remastered)", "Angie", "Rain"],
  ["Stan (feat. Dido) (Live)", "Creep (Acoustic)", "Stan (Live)", "Creep (Acoustic)"],
  ["Help (Live / Remastered 2009)", "P.Y.T. (Pretty Young Thing)", "Help (Live / Remastered 2009)", "P.Y.T. (Pretty Young Thing)"],
  ["Stay (With Me)", "Down (From the Start)", "Stay (With Me)", "Down (From the Start)"],
  // Both have it: it tells nothing.
  ["22 (Taylor's Version)", "Red (Taylor's Version)", "22", "Red"],
  // It is all that tells them apart.
  ["Hurt (Remastered 1999)", "Hurt (Remastered 2009)", "Hurt (Remastered 1999)", "Hurt (Remastered 2009)"],
  ["Hurt (Remastered 1999)", "Hurt", "Hurt (Remastered 1999)", "Hurt"],
])("%s against %s", (a, b, shortA, shortB) => {
  expect(partsOfDuel([a, b]).map(({ name, more }) => [name, more].filter(Boolean).join(" "))).toEqual([shortA, shortB]);
});

const TITLES = [
  "Contact", "Get Lucky (feat. Pharrell Williams and Nile Rodgers)", "Harder, Better, Faster, Stronger", "Hard Feelings/Loveless", "P.Y.T. (Pretty Young Thing)",
  "Why'd You Only Call Me When You're High?", "The Christmas Song (Merry Christmas To You) (Remastered 1999)", "Supercalifragilisticexpialidocious (Live)", "(Intro)",
  "If You're Too Shy Then Let Me Know And I Will Tell You All About What Happened To Us That Night In The City When Everything Was Still New",
];

// On Home, on an iPhone whose display is zoomed, on the smallest one, on an ordinary one, on one that unfolds.
test.each([212, 232, 331, 382, 560])("two titles never meet on a card of %i, nor go out of their lines", (card) => {
  for (const taken of [86, 148]) {
    for (const a of TITLES) {
      for (const b of TITLES) {
        const drawn = drawTitles([a, b], card, taken);
        expect(heightOf(drawn[0]) + heightOf(drawn[1])).toBeLessThanOrEqual(card - taken);
        for (const { size, moreSize, lines, more } of drawn) {
          expect(lines).toBeGreaterThan(0);
          if (more) expect(moreSize).toBeLessThanOrEqual(size);
        }
      }
    }
  }
});

test("a short name is as large as ever, whatever is in brackets after it", () => {
  const [plain, long] = drawTitles(["Heroes", "Heroes (Live in Berlin)"], 382, 86);
  expect(long.size).toBe(plain.size);
  expect(long.size).toBeGreaterThan(40);
  expect(long).toMatchObject({ lines: 1, moreSize: 22, moreLines: 1 });
});

test("on a page, the titles start smaller, and leave more of the cover to see", () => {
  const [whole] = drawTitles(["P.Y.T. (Pretty Young Thing)", "Baby Be Mine"], 382, 86);
  const [onPage] = drawTitles(["P.Y.T. (Pretty Young Thing)", "Baby Be Mine"], 382, 86, 0.66);
  expect(onPage.size).toBeCloseTo(whole.size * 0.66);
  expect(heightOf(onPage)).toBeLessThan(heightOf(whole));
});
