import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter } from "react-router";
import { App } from "@/app";
import { createRoutes } from "@/app-routes";
import { LANGUAGE_KEY } from "@/lib/language";
import { fakeApi } from "@/test/render";
import { session } from "@choosy/shared/api";
import { speak } from "@choosy/shared/i18n";

const guest = { user_id: 1, code: "leacode", username: "Guest", email: null, avatar_url: null, avatar_design: null, record_skin: null, eyes_skin: null, is_guest: true, is_admin: false, is_suggested: true, visibility: "public" };
const open = (path: string) => render(<App router={createMemoryRouter(createRoutes(), { initialEntries: [path] })} />);

afterEach(() => {
  localStorage.removeItem(LANGUAGE_KEY);
  speak("en");
  vi.unstubAllGlobals();
});

test("a visitor turns the landing page to French, and signs up in French", async () => {
  session.clear();
  const calls = fakeApi({ "GET /auth/demo": () => ({ enabled: true }), "POST /auth/email-check": () => null });
  open("/");
  await userEvent.click(within(await screen.findByRole("group", { name: "Language" })).getByRole("button", { name: "Français" }));
  expect(await screen.findByRole("button", { name: "Essayer sans compte" })).toBeInTheDocument();
  expect(localStorage.getItem(LANGUAGE_KEY)).toBe("fr");
  await userEvent.click(screen.getByRole("button", { name: "S’inscrire" }));
  // Another language would empty the form.
  expect(screen.queryByRole("group", { name: "Langue" })).toBeNull();
  expect(screen.getByLabelText(/^Quel est ton e-mail/)).toHaveFocus();
  expect(screen.getByText("1 sur 3")).toBeInTheDocument();
  await userEvent.keyboard("lea@example.com{Enter}");
  expect(await screen.findByLabelText("Choisis un mot de passe")).toHaveAttribute("placeholder", "8 caractères minimum");
  await userEvent.keyboard("court{Enter}");
  expect(await screen.findByText("Il faut au moins 8 caractères.")).toBeInTheDocument();
  expect(calls.some(({ key }) => key === "POST /auth/register")).toBe(false);
});

test("a guest chooses the language in the settings, and back", async () => {
  session.set("token");
  fakeApi({ "GET /users/me": () => guest, "GET /playlists": () => [] });
  open("/settings");
  await userEvent.click(await screen.findByRole("radio", { name: "Français" }));
  expect(await screen.findByRole("heading", { name: "Langue" })).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "Français" })).toBeChecked();
  await userEvent.click(screen.getByRole("radio", { name: "English" }));
  expect(await screen.findByRole("heading", { name: "Language" })).toBeInTheDocument();
});
