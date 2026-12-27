import { cut, paintChallenge, short, wrapped, type Pen, type StoryTools } from "./story";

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

describe("the picture of a challenge", () => {
  /** Draws nothing, and remembers what was asked. A letter is half as wide as it is high. */
  const draw = async (title: string) => {
    const written: string[] = [];
    const pictures: Record<string, { x: number; y: number; size: number }> = {};
    const light = { addColorStop: () => undefined };
    const known: Partial<Pen> = {
      font: "0",
      measureText: (text) => ({ width: (text.length * Number(known.font)) / 2 }),
      fillText: (text) => void written.push(text),
      drawImage: (image, x, y, size) => void (pictures[(image as { of: string }).of] = { x, y, size }),
      createLinearGradient: () => light,
      createRadialGradient: () => light,
      createConicGradient: () => light,
    };
    const pen = new Proxy(known, { get: (all, key) => Reflect.get(all, key) ?? (() => undefined) }) as Pen;
    const tools: StoryTools = {
      font: (_, size) => String(size),
      spaced: () => undefined,
      path: () => ({}),
      picture: () => Promise.resolve({ of: "cover" }),
      trophy: () => Promise.resolve({ of: "record" }),
      blurred: () => ({ of: "light" }),
      grain: () => ({}),
    };
    await paintChallenge(pen, tools, { record: "platinum", skin: "gem", ranking: 1, title, cover: "cover.jpg" });
    return { written, cover: pictures.cover!, record: pictures.record! };
  };

  test("a long title takes two lines rather than being cut", async () => {
    const { written } = await draw("Random Access Memories, the Anniversary Edition");
    expect(written.join(" ")).toContain("Random Access Memories, the Anniversary Edition");
  });

  test("the record is never behind the cover, nor beside it", async () => {
    const { cover, record } = await draw("Brol");
    expect(cover.y).toBeGreaterThan(record.y + record.size);
  });
});
