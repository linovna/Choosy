import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { api, session } from "@/lib/api";

export function ChangePasswordButton() {
  const [open, setOpen] = useState(false);
  // A new dialog each time: it must not keep what was typed, nor an old error.
  const [openings, setOpenings] = useState(0);
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => {
          setOpenings((n) => n + 1);
          setOpen(true);
        }}
      >
        Change password
      </Button>
      <ChangePasswordDialog key={openings} open={open} onOpenChange={setOpen} />
    </>
  );
}

function ChangePasswordDialog(dialog: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const save = useMutation({
    mutationFn: api.changePassword,
    // Here and not in `mutate`: the old token is dead, even if the dialog was closed or replaced meanwhile.
    onSuccess: (token) => {
      session.set(token.access_token);
      toast.success("Password changed");
    },
  });
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // For React, this dialog is inside the form of the account, which would be sent too.
    event.stopPropagation();
    const values = new FormData(event.currentTarget);
    save.mutate(
      { current_password: String(values.get("current_password")), new_password: String(values.get("new_password")) },
      { onSuccess: () => dialog.onOpenChange(false) },
    );
  };
  return (
    <Dialog {...dialog} title="Change your password" description="Your other devices will be signed out.">
      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <Field label="Current password" name="current_password" type="password" autoComplete="current-password" required />
        <Field label="New password (8 characters or more)" name="new_password" type="password" autoComplete="new-password" minLength={8} required />
        {save.error && <ErrorText>{save.error.message}</ErrorText>}
        <DialogFooter>
          <Button type="submit" busy={save.isPending}>
            Change password
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
