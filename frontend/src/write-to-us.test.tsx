import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { toast, Toaster } from "sonner";
import { IdeaInvitation } from "@/components/write-to-us";
import { fakeApi, playlist, renderApp } from "@/test/render";
import { session } from "@choosy/shared/api";
import { createQueryClient } from "@choosy/shared/queries";

const guest = { user_id: 1, code: "leacode", username: "Guest", email: null, avatar_design: null, record_skin: null, eyes_skin: null, is_guest: true, is_admin: false, is_suggested: true, visibility: "public" };

beforeEach(() => session.set("token"));
afterEach(() => vi.unstubAllGlobals());

test("a guest writes a problem from the settings, and sees where to get an answer", async () => {
  const calls = fakeApi({ "GET /users/me": () => guest, "GET /playlists": () => [], "POST /feedback": () => null });
  renderApp("/settings");
  await userEvent.click(await screen.findByRole("button", { name: "Get help" }));
  expect(await screen.findByRole("link", { name: /^Need an answer\? Write to / })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  await userEvent.type(screen.getByRole("textbox", { name: "What does not work?" }), " No sound ");
  await userEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByText("Thank you")).toBeInTheDocument();
  expect(calls.find(({ key }) => key === "POST /feedback")?.body).toEqual({ kind: "problem", words: "No sound" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("an idea is asked for after enough duels, and not again once refused", async () => {
  let duels = 99;
  fakeApi({ "GET /playlists": () => [playlist({ nb_comparisons: duels })] });
  const show = () => {
    const client = createQueryClient(toast.error);
    render(
      <QueryClientProvider client={client}>
        <IdeaInvitation />
        <Toaster />
      </QueryClientProvider>,
    );
    return waitFor(() => expect(client.isFetching()).toBe(0));
  };
  const line = () => screen.queryByRole("button", { name: "An idea to make Choosy better?" });
  await show();
  expect(line()).toBeNull();
  cleanup();
  duels = 100;
  await show();
  expect(line()).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "No idea for now" }));
  expect(line()).toBeNull();
  cleanup();
  await show();
  expect(line()).toBeNull();
});
