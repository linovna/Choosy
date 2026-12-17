import { useMutation } from "@tanstack/react-query";
import { PencilIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { ChangePasswordField } from "@/components/change-password";
import { PictureEditor, usePictureDraft } from "@/components/picture-editor";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { api, type User } from "@/lib/api";
import { useProfileMutation } from "@/lib/queries";

/** The one way to change the picture, the name, the email and the password, from the settings. */
export function EditAccountButton({ user }: { user: User }) {
  const { edit, dialog } = useEditAccount(user);
  return (
    <>
      <Button variant="secondary" onClick={edit}>
        <PencilIcon aria-hidden /> Edit account
      </Button>
      {dialog}
    </>
  );
}

/** The avatar of the person signed in, on their profile: it opens the same dialog. */
export function EditableAvatar({ user, className }: { user: User; className?: string }) {
  const { edit, dialog } = useEditAccount(user);
  return (
    <>
      <button type="button" aria-label="Edit account" onClick={edit} className="group relative w-fit shrink-0 self-start rounded-full">
        <Avatar person={user} className={className} />
        <span
          className="absolute right-0 bottom-0 grid size-[28%] min-h-7 min-w-7 place-items-center rounded-full bg-elevated ring-4 ring-page transition-colors group-hover:bg-foreground group-hover:text-page"
          aria-hidden
        >
          <PencilIcon className="size-1/2" />
        </span>
      </button>
      {dialog}
    </>
  );
}

function useEditAccount(user: User) {
  const [open, setOpen] = useState(false);
  // A new dialog each time: it must not keep what was left without saving.
  const [openings, setOpenings] = useState(0);
  return {
    edit: () => {
      setOpenings((n) => n + 1);
      setOpen(true);
    },
    dialog: <EditAccountDialog key={openings} user={user} open={open} onOpenChange={setOpen} />,
  };
}

/** The picture first, since it is what people come to play with; the rest stands beside it, or under it on a phone. */
function EditAccountDialog({ user, ...dialog }: { user: User; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [password, setPassword] = useState("");
  const picture = usePictureDraft(user);
  const newEmail = email.trim().toLowerCase() !== user.email;
  const renamed = username.trim() !== user.username || newEmail;
  const saveAccount = useProfileMutation(() =>
    api.updateMe({ username: username.trim(), ...(newEmail && { email: email.trim(), current_password: password }) }),
  );
  const savePicture = useProfileMutation(() => picture.save());
  const save = useMutation({
    mutationFn: async () => {
      // The account first: it is the one that may be refused, and then nothing is saved.
      if (renamed) await saveAccount.mutateAsync();
      if (picture.changed) await savePicture.mutateAsync();
    },
  });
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
    <Dialog {...dialog} title="Your account" wide>
      <form onSubmit={onSubmit} className="grid gap-x-10 gap-y-6 md:grid-cols-[25rem_minmax(0,1fr)] md:grid-rows-[auto_1fr]">
        <div className="min-w-0 md:row-span-2">
          <PictureEditor user={user} draft={picture} />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Field label="Name" name="name" autoComplete="nickname" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={50} required />
          <Field label="Email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          {/* The same place for both: one password at a time. */}
          {newEmail ? (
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
          ) : (
            <ChangePasswordField />
          )}
        </div>
        {/* On a phone, it stays in sight while the picture changes, with what went wrong. */}
        <div className="sticky -bottom-6 -mx-6 -mb-6 flex flex-col gap-3 bg-popover px-6 pt-3 pb-6 md:static md:m-0 md:self-end md:p-0">
          {save.error && <ErrorText>{save.error.message}</ErrorText>}
          <DialogFooter>
            <Button type="submit" busy={save.isPending} disabled={!(renamed || picture.changed) || !username.trim() || picture.opening}>
              Save
            </Button>
          </DialogFooter>
        </div>
      </form>
    </Dialog>
  );
}
