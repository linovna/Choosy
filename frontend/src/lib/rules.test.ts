import { readFileSync } from "node:fs";
import { RECORDS } from "@/lib/ranking";
import { chanceToWin, doseOf, duelsForRecords, RULES, TASTES } from "@/lib/rules";

const read = (...files: string[]) => files.map((file) => readFileSync(`${process.cwd()}/../backend/app/${file}.py`, "utf8")).join("\n");
const backend = read("core/ranking", "services/rating_service", "services/compatibility_service");
// `EARLY_STEPS, EARLY_PULL = 100, 8.0` is one line there.
const tastes = read("services/taste_model", "services/taste_map", "services/taste_space_service").replace(/^(\w+), (\w+) = (.+), (.+)$/gm, "$1 = $3\n$2 = $4");

test.each(Object.entries(RULES))("the page tells the %s of the server", (name, value) => {
  const found = new RegExp(`^${name} = ([\\d.]+)`, "m").exec(backend);
  expect(Number(found?.[1])).toBe(value);
});

test.each(Object.entries(TASTES))("the page tells the %s of the tastes", (name, value) => {
  expect(Number(new RegExp(`^${name} = ([\\d.]+)`, "m").exec(tastes)?.[1])).toBe(value);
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
