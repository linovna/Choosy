import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { session } from "@/lib/api";
import { fakeApi, renderApp } from "@/test/render";

// These pages load their formulas: more than the usual second on a busy computer.
const LOADING = { timeout: 4000 };

afterEach(() => vi.unstubAllGlobals());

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
  expect(await screen.findByRole("heading", { name: "From Elo to a fit" }, LOADING)).toBeInTheDocument();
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
  expect(await screen.findByRole("heading", { name: "A table full of holes" }, LOADING)).toBeInTheDocument();
  expect(document.querySelector(".katex-error")).toBeNull();
  expect(error).not.toHaveBeenCalled();

  await userEvent.click(screen.getByRole("button", { name: "The rarest" }));
  expect(screen.getByRole("img", { name: /have a more common one/ })).toHaveAccessibleName(/(9\d|100)% have/);
});
