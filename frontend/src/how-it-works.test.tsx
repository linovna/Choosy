import { screen } from "@testing-library/react";
import { session } from "@/lib/api";
import { fakeApi, renderApp } from "@/test/render";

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
