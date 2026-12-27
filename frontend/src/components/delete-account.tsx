import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { api } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { signOut } from "@/lib/sign-out";

export function DeleteAccountButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)} className="text-destructive hover:bg-destructive/10 hover:text-destructive">
        {t("Delete account")}
      </Button>
      <Dialog
        alert
        open={open}
        onOpenChange={setOpen}
        title={t("Delete your account?")}
        description={t("Your rankings, playlists and friends are erased for good. The playlists you share disappear for the others too.")}
      >
        <DeleteAccountForm onCancel={() => setOpen(false)} />
      </Dialog>
    </>
  );
}

/** Mounted with the dialog only: the password does not stay after closing. */
function DeleteAccountForm({ onCancel }: { onCancel: () => void }) {
  const remove = useMutation({
    mutationFn: (current_password: string) => api.deleteAccount({ current_password }),
    onSuccess: () => {
      signOut();
      toast.success(t("Account deleted"));
    },
  });
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!remove.isPending) remove.mutate(String(new FormData(event.currentTarget).get("current_password")));
  };
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <Field label={t("Current password")} name="current_password" type="password" autoComplete="current-password" required />
      {remove.error && <ErrorText>{remove.error.message}</ErrorText>}
      <DialogFooter>
        <Button variant="secondary" onClick={onCancel} disabled={remove.isPending}>
          {t("Cancel")}
        </Button>
        <Button type="submit" variant="destructive" busy={remove.isPending}>
          {t("Delete my account")}
        </Button>
      </DialogFooter>
    </form>
  );
}
