import { screen } from "@testing-library/react";
import { session } from "@choosy/shared/api";
import { fakeApi, renderApp } from "@/test/render";

afterEach(() => vi.unstubAllGlobals());

test("anyone can read about privacy without an account", async () => {
  session.clear();
  fakeApi({});
  renderApp("/privacy");
  expect(await screen.findByRole("heading", { name: "Privacy" })).toBeInTheDocument();
  expect(screen.getByText(/“Delete my account”/)).toBeInTheDocument();
  expect(screen.getByText(/The ideas and problems you write to us/)).toBeInTheDocument();
});
