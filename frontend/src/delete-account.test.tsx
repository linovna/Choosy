import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast, Toaster } from "sonner";
import { DeleteAccountButton } from "@/components/delete-account";
import { session } from "@choosy/shared/api";
import { createQueryClient } from "@choosy/shared/queries";
import { fakeApi } from "@/test/render";

const REQUEST = "DELETE /users/me";

async function openDialog() {
  await userEvent.click(screen.getByRole("button", { name: "Delete account" }));
  return screen.findByRole("alertdialog", { name: "Delete your account?" });
}

beforeEach(() => {
  session.set("token");
  render(
    <QueryClientProvider client={createQueryClient(toast.error)}>
      <DeleteAccountButton />
      <Toaster />
    </QueryClientProvider>,
  );
});

it("deletes the account with the password, then signs out", async () => {
  const calls = fakeApi({ [REQUEST]: () => new Response(null, { status: 204 }) });
  expect(await openDialog()).toHaveTextContent("disappear for the others too");
  await userEvent.type(screen.getByLabelText("Current password"), "password123{Enter}");
  expect(await screen.findByText("Account deleted")).toBeInTheDocument();
  expect(calls).toEqual([{ key: REQUEST, body: { current_password: "password123" } }]);
  expect(session.get()).toBeNull();
});

it("keeps the dialog open on a wrong password, and nothing after closing", async () => {
  const calls = fakeApi({ [REQUEST]: () => Response.json({ detail: "The current password is wrong" }, { status: 403 }) });
  await openDialog();
  await userEvent.type(screen.getByLabelText("Current password"), "wrong");
  await userEvent.click(screen.getByRole("button", { name: "Delete my account" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("The current password is wrong");
  expect(session.get()).toBe("token");

  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(calls).toHaveLength(1);
  await openDialog();
  expect(screen.getByLabelText("Current password")).toHaveValue("");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("asks for the password before anything is sent", async () => {
  const calls = fakeApi({});
  await openDialog();
  await userEvent.click(screen.getByRole("button", { name: "Delete my account" }));
  expect(calls).toEqual([]);
});
