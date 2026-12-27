import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session } from "@choosy/shared/api";
import { FRENCH } from "@choosy/shared/fr/french";
import { speak } from "@choosy/shared/i18n";
import { fakeApi, renderApp } from "@/test/render";

afterEach(() => {
  vi.unstubAllGlobals();
  speak("en");
});

test("anyone can read how it works without an account, and nothing is asked to the server", async () => {
  session.clear();
  const calls = fakeApi({});
  const router = renderApp("/how-it-works");
  expect(await screen.findByRole("heading", { name: "How it works" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Try Choosy" })).toHaveAttribute("href", "/");
  expect(router.state.location.pathname).toBe("/how-it-works");
  expect(calls).toEqual([]);
});

test("every link of the summary has its section", async () => {
  session.clear();
  fakeApi({});
  renderApp("/how-it-works");
  await screen.findByRole("heading", { name: "How it works" });
  const links = screen.getByRole("navigation", { name: "On this page" }).querySelectorAll("a");
  const ids = [...document.querySelectorAll("section[id]")].map((section) => `#${section.id}`);
  expect([...links].map((link) => link.getAttribute("href"))).toEqual(ids);
});

test("the maths have their own tab, with real formulas", async () => {
  session.clear();
  fakeApi({});
  const error = vi.spyOn(console, "error");
  const router = renderApp("/how-it-works");
  await userEvent.click(await screen.findByRole("link", { name: "The maths" }));
  expect(await screen.findByRole("heading", { name: "From Elo to a fit" })).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/how-it-works/maths");
  expect(document.querySelectorAll(".katex-display").length).toBeGreaterThan(20);
  expect(document.querySelector(".katex-error")).toBeNull();
  expect(error).not.toHaveBeenCalled();

  await userEvent.click(screen.getByRole("button", { name: "Elo of chess" }));
  expect(screen.getByRole("img", { name: /After 10 duels per song/ })).toBeInTheDocument();
});

test("the tastes have theirs, where one person can be looked at", async () => {
  session.clear();
  fakeApi({});
  const error = vi.spyOn(console, "error");
  renderApp("/how-it-works/tastes");
  expect(await screen.findByRole("heading", { name: "A table full of holes" })).toBeInTheDocument();
  expect(document.querySelector(".katex-error")).toBeNull();
  expect(error).not.toHaveBeenCalled();

  await userEvent.click(screen.getByRole("button", { name: "The rarest" }));
  expect(screen.getByRole("img", { name: /have a more common one/ })).toHaveAccessibleName(/(9\d|100)% have/);
});

/** Without its formulas. */
function wordsOf(text: Element) {
  const words = text.cloneNode(true) as Element;
  words.querySelectorAll(".katex").forEach((formula) => formula.remove());
  return words.textContent;
}

/** What a language does not change in each section: its paragraphs, their numbers, and the formulas but for their words. */
const skeleton = () =>
  [...document.querySelectorAll("section[id]")].map((section) => ({
    id: section.id,
    pieces: [...section.children].map((child) => child.tagName),
    numbers: [...section.querySelectorAll(":scope > p, :scope > aside, :scope > div td, :scope > div caption")].map((text) =>
      [...wordsOf(text).replace(/(\d)[,\u202f](?=000)/g, "$1").replace(/(\d),(?=\d)/g, "$1.").matchAll(/\d+(\.\d+)?/g)].map(([n]) => n).sort(),
    ),
    formulas: [...section.querySelectorAll("annotation")]
      .map((tex) => tex.textContent.replace(/\\(text|operatorname)\{[^}]*\}/g, "").replaceAll("{,}", ".").replaceAll(" ;\\; ", ", "))
      .sort(),
  }));

test.each(["maths", "tastes"])("the French article of the %s says the same, with the same formulas and figures", async (article) => {
  session.clear();
  fakeApi({});
  renderApp(`/how-it-works/${article}`);
  await screen.findByRole("heading", { name: "References" });
  const english = skeleton();
  cleanup();
  speak("fr", FRENCH);
  renderApp(`/how-it-works/${article}`);
  await screen.findByRole("heading", { name: "Références" });
  expect(skeleton()).toEqual(english);
  expect(document.querySelector(".katex-error")).toBeNull();
  // What a keyboard gives, instead of ’ and of the narrow spaces.
  const texts = [...document.querySelectorAll("section > :is(h2, h3, p, aside)")];
  expect(texts.filter((text) => /'| [:;?!»%]|« /.test(wordsOf(text)))).toEqual([]);
});

test("the figures and the short page are in French too", async () => {
  session.clear();
  fakeApi({});
  speak("fr", FRENCH);
  renderApp("/how-it-works");
  expect(await screen.findByRole("heading", { name: "Entre amis" })).toBeInTheDocument();
  expect(screen.getByText("80 à 91 %")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("link", { name: "Les maths" }));
  await userEvent.click(await screen.findByRole("button", { name: "Elo des échecs" }));
  expect(screen.getByRole("img", { name: /Après 10 duels par titre/ })).toBeInTheDocument();
});
