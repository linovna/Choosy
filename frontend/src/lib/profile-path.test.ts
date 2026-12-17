import { codeIn, profilePath } from "@/lib/profile-path";

test.each([
  ["lea", "/u/lea-7k2pr4xt"],
  ["  Éléonore D'Arc ", "/u/eleonore-d-arc-7k2pr4xt"],
  ["a/b?#%", "/u/a-b-7k2pr4xt"],
  ["🎧", "/u/7k2pr4xt"],
])("the address of %s has a name to read, and a code to find it", (username, path) => {
  expect(profilePath({ username, code: "7k2pr4xt" })).toBe(path);
  expect(codeIn(path.slice("/u/".length))).toBe("7k2pr4xt");
});
