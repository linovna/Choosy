import { cut, short, wrapped } from "@/lib/story";

const measure = (text: string) => text.length;

test("words go on as few lines as they can", () => {
  expect(wrapped("harder better faster stronger", 13, measure)).toEqual(["harder better", "faster", "stronger"]);
  expect(wrapped("  one   more time ", 20, measure)).toEqual(["one more time"]);
  expect(wrapped("supercalifragilistic day", 5, measure)).toEqual(["supercalifragilistic", "day"]);
});

test("a title too long ends with an ellipsis, without cutting a symbol in two", () => {
  expect(cut("one more time", 20, measure)).toBe("one more time");
  expect(cut("one more time", 9, measure)).toBe("one more…");
  expect(cut("\u{1F3B5}\u{1F3B5}\u{1F3B5}", 5, measure)).toBe("\u{1F3B5}\u{1F3B5}…");
});

test("a title goes without its guests", () => {
  expect(short("Get Lucky (feat. Pharrell Williams and Nile Rodgers)")).toBe("Get Lucky");
  expect(short("Fly Me to the Moon (In Other Words)")).toBe("Fly Me to the Moon (In Other Words)");
  expect(short("Come [ft. Someone] Back")).toBe("Come Back");
});
