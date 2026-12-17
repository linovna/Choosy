import { readFileSync } from "node:fs";
import { RECORDS } from "@/lib/ranking";
import { chanceToWin, doseOf, duelsForRecords, RULES } from "@/lib/rules";

const backend = ["core/ranking", "services/rating_service", "services/compatibility_service"]
  .map((file) => readFileSync(`${process.cwd()}/../backend/app/${file}.py`, "utf8"))
  .join("\n");

test.each(Object.entries(RULES))("the page tells the %s of the server", (name, value) => {
  const found = new RegExp(`^${name} = ([\\d.]+)`, "m").exec(backend);
  expect(Number(found?.[1])).toBe(value);
});

test("the records of the server", () => {
  const found = /^RECORDS = \{(.*)\}/m.exec(backend)![1]!;
  const { diamond, platinum } = Object.fromEntries(RECORDS.map((r) => [r.name, r.rounds]));
  expect(found).toBe(`"diamond": ${diamond}, "platinum": ${platinum}, "gold": PLACEMENT_MATCH_THRESHOLD`);
});

test("400 points ahead is ten wins for one loss", () => {
  expect(chanceToWin(0)).toBe(0.5);
  expect(chanceToWin(400)).toBeCloseTo(10 / 11);
  expect(chanceToWin(-400)).toBeCloseTo(1 / 11);
});

test("the duels of a dose and of each record", () => {
  expect([2, 3, 12, 29, 30, 60].map(doseOf)).toEqual([1, 3, 12, 29, 20, 20]);
  expect(duelsForRecords(12).map((r) => r.duels)).toEqual([30, 60, 120]);
  expect(duelsForRecords(13)[0]!.duels).toBe(33);
});
