import { PencilIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { api, type User } from "@/lib/api";
import { useProfileMutation } from "@/lib/queries";

/** The name and the email, changed in a dialog. */
export function EditProfileButton({ user }: { user: User }) {
  const [open, setOpen] = useState(false);
  // A new dialog each time: it must not keep what was left without saving.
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
        <PencilIcon aria-hidden /> Edit profile
      </Button>
      <EditProfileDialog key={openings} user={user} open={open} onOpenChange={setOpen} />
    </>
  );
}

function EditProfileDialog({ user, ...dialog }: { user: User; open: boolean; onOpenChange: (open: boolean) => void }) {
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
        toast.success("Profile saved");
      },
    });
  };
  return (
    <Dialog {...dialog} title="Your profile">
      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <Field label="Name" name="name" autoComplete="nickname" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={50} required />
        <Field label="Email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        {newEmail && (
          <Field
            label="Current password"
            name="current_password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        )}
        {save.error && <ErrorText>{save.error.message}</ErrorText>}
        <DialogFooter>
          <Button type="submit" busy={save.isPending} disabled={!changed || !username.trim()}>
            Save
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
