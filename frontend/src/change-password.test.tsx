import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast, Toaster } from "sonner";
import { ChangePasswordField } from "@/components/change-password";
import { session } from "@choosy/shared/api";
import { createQueryClient } from "@choosy/shared/queries";
import { fakeApi } from "@/test/render";

beforeEach(() => session.set("token"));
afterEach(() => vi.unstubAllGlobals());

const CURRENT = "Current password";
const NEW = "New password (8 characters or more)";
const refused = () => Response.json({ detail: "The current password is wrong" }, { status: 403 });

function setup(answer: () => unknown) {
  const calls = fakeApi({ "POST /users/me/password": answer });
  render(
    <QueryClientProvider client={createQueryClient(toast.error)}>
      <ChangePasswordField />
      <Toaster />
    </QueryClientProvider>,
  );
  return calls;
}

const open = () => userEvent.click(screen.getByRole("button", { name: "Change password" }));
const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

async function submit() {
  await userEvent.type(await screen.findByLabelText(CURRENT), "old password");
  await userEvent.type(screen.getByLabelText(NEW), "new password{Enter}");
}

test("changes the password, keeps this device signed in and closes", async () => {
  const calls = setup(() => ({ access_token: "new token", token_type: "bearer" }));
  await open();
  expect(await screen.findByRole("dialog")).toHaveTextContent("Your other devices will be signed out.");
  await submit();
  await closed();
  expect(calls).toEqual([{ key: "POST /users/me/password", body: { current_password: "old password", new_password: "new password" } }]);
  expect(session.get()).toBe("new token");
  expect(await screen.findByText("Password changed")).toBeInTheDocument();
});

test("a refused password stays in the dialog, and is forgotten when it opens again", async () => {
  setup(refused);
  await open();
  await submit();
  expect(await screen.findByRole("alert")).toHaveTextContent("The current password is wrong");
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(session.get()).toBe("token");

  await userEvent.keyboard("{Escape}");
  await closed();
  await open();
  expect(await screen.findByLabelText(CURRENT)).toHaveValue("");
  expect(screen.getByLabelText(NEW)).toHaveValue("");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("the new token is kept even when the dialog was closed and opened again before the answer", async () => {
  let answer!: (token: unknown) => void;
  setup(() => new Promise((resolve) => (answer = resolve)));
  await open();
  await submit();
  await userEvent.keyboard("{Escape}");
  await closed();
  await open();
  await screen.findByRole("dialog");
  answer({ access_token: "new token", token_type: "bearer" });
  await waitFor(() => expect(session.get()).toBe("new token"));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});
