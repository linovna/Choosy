import { PencilIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ChangePasswordButton } from "@/components/change-password";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { api, type User } from "@/lib/api";
import { useProfileMutation } from "@/lib/queries";

/** The one way to change the name, the email and the password. */
export function EditAccountButton({ user }: { user: User }) {
  const [open, setOpen] = useState(false);
  // A new dialog each time: it must not keep what was left without saving.
  const [openings, setOpenings] = useState(0);
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          setOpenings((n) => n + 1);
          setOpen(true);
        }}
      >
        <PencilIcon aria-hidden /> Edit account
      </Button>
      <EditAccountDialog key={openings} user={user} open={open} onOpenChange={setOpen} />
    </>
  );
}

function EditAccountDialog({ user, ...dialog }: { user: User; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [password, setPassword] = useState("");
  const newEmail = email.trim().toLowerCase() !== user.email;
  const changed = username.trim() !== user.username || newEmail;
  const save = useProfileMutation(() =>
    api.updateMe({ username: username.trim(), ...(newEmail && { email: email.trim(), current_password: password }) }),
  );
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(undefined, {
      onSuccess: () => {
        dialog.onOpenChange(false);
        toast.success("Account saved");
      },
    });
  };
  return (
    <Dialog {...dialog} title="Your account">
      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <Field label="Name" name="name" autoComplete="nickname" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={50} required />
        <Field label="Email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        {newEmail && (
          <Field
            label="Current password"
            hint="To confirm your new email."
            name="current_password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        )}
        {save.error && <ErrorText>{save.error.message}</ErrorText>}
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm font-medium">Password</p>
          <ChangePasswordButton />
        </div>
        <DialogFooter>
          <Button type="submit" busy={save.isPending} disabled={!changed || !username.trim()}>
            Save
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
