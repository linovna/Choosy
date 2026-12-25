import { enlarged, thumbnail } from "./cover-size";

const deezer = (size: string) => `https://cdn-images.dzcdn.net/images/cover/5718f7c81c27e0b2417e2a4c45224f8a/${size}-000000-80-0-0.jpg`;

test("a big cover of Deezer is asked for smaller", () => {
  expect(thumbnail(deezer("500x500"))).toBe(deezer("250x250"));
  expect(thumbnail("https://e-cdns-images.dzcdn.net/images/cover/abc/1000x1000.jpg")).toBe("https://e-cdns-images.dzcdn.net/images/cover/abc/250x250.jpg");
});

test.each([null, deezer("56x56"), deezer("250x250"), "/api/v1/covers/500x500-token", "https://other.test/images/500x500.jpg"])("%s stays as it is", (url) => {
  expect(thumbnail(url)).toBe(url);
});

test("a cover for the whole width of a phone", () => {
  expect(enlarged(deezer("500x500"))).toBe(deezer("1000x1000"));
  expect(enlarged("/api/v1/covers/500x500-token")).toBe("/api/v1/covers/500x500-token");
});
