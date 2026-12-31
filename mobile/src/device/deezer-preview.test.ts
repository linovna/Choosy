import { previewFromDeezer } from "@/device/deezer-preview";

const SOUND = "https://cdnt-preview.dzcdn.net/1.mp3";
/** What Deezer answers, by address. */
const deezer = (answers: Record<string, object>) =>
  jest.spyOn(global, "fetch").mockImplementation(async (url) => ({ json: async () => answers[String(url).split("/track/")[1]!] ?? { error: { code: 800 } } }) as Response);

test("a track taken off Deezer is heard from the same recording, put online again", async () => {
  const asked = deezer({ 7: { id: 7, preview: "", isrc: "FR1" }, "isrc:FR1": { id: 8, preview: SOUND, isrc: "FR1" } });
  expect(await previewFromDeezer(7)).toBe(SOUND);
  expect(asked).toHaveBeenCalledTimes(2);
});

test("nothing else than the same recording takes its place", async () => {
  deezer({ 7: { id: 7, preview: "", isrc: "FR1" }, "isrc:FR1": { id: 8, preview: SOUND, isrc: "FR2" } });
  expect(await previewFromDeezer(7)).toBe("");
  deezer({ 7: { id: 7, preview: "", isrc: "FR1" } });
  expect(await previewFromDeezer(7)).toBe("");
});

test("a track that has its own preview takes one request, and an error says nothing", async () => {
  const asked = deezer({ 7: { id: 7, preview: SOUND, isrc: "FR1" } });
  asked.mockClear();
  expect(await previewFromDeezer(7)).toBe(SOUND);
  expect(asked).toHaveBeenCalledTimes(1);
  expect(await previewFromDeezer(9)).toBeNull();
});
