import { expect, test } from "vitest";
import { fileName, rankingFile, rankingText, serviceFor } from "./ranking-file";

const SONGS = [
  { track_id: 2, title: 'Say "Hello", again', artist: "Someone", album: "One, two" },
  { track_id: 1, title: "Été", artist: "Ana", album: "Été" },
];

test("a ranking leaves as a table, in its order, whatever its titles hold", () => {
  expect(rankingFile(SONGS).split("\r\n")).toEqual([
    '"title","artist","album","link"',
    '"Say ""Hello"", again","Someone","One, two","https://www.deezer.com/track/2"',
    '"Été","Ana","Été","https://www.deezer.com/track/1"',
  ]);
  expect(rankingText(SONGS)).toBe('Someone - Say "Hello", again\nAna - Été');
});

test("its name is one that a file can have", () => {
  expect(fileName('AC/DC: "Live"?')).toBe("AC DC Live.csv");
  expect(fileName("???")).toBe("Choosy.csv");
});

test("a long ranking goes to who takes it whole for free", () => {
  expect(serviceFor(200).name).toBe("Soundiiz");
  expect(serviceFor(201).name).toBe("Tune My Music");
  expect(serviceFor(3000).name).toBe("Tune My Music");
});
