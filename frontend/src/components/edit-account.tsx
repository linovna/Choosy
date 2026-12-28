import { useMutation } from "@tanstack/react-query";
import { ChevronDownIcon, PencilIcon } from "lucide-react";
import { useCallback, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { ChangePasswordField } from "@/components/change-password";
import { PictureEditor } from "@/components/picture-editor";
import { useDrawing } from "@choosy/shared/use-drawing";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { api, MAX_NAME_LENGTH, type User } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { cn } from "@/lib/cn";
import { useProfileMutation } from "@choosy/shared/queries";

/** In the settings: everything that can be changed shows at once. */
export function EditAccountButton({ user }: { user: User }) {
  const { edit, dialog } = useEditAccount(user, "account");
  return (
    <>
      <Button variant="secondary" onClick={edit}>
        <PencilIcon aria-hidden /> {t("Edit account")}
      </Button>
      {dialog}
    </>
  );
}

/** The avatar of the person signed in, on their profile: it opens the same dialog, on the picture alone. */
export function EditableAvatar({ user, className }: { user: User; className?: string }) {
  const { edit, dialog } = useEditAccount(user, "picture");
  return (
    <>
      <button type="button" aria-label={t("Edit picture")} onClick={edit} className="group relative w-fit shrink-0 self-start rounded-full">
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

type Start = "picture" | "account";

function useEditAccount(user: User, start: Start) {
  const [open, setOpen] = useState(false);
  // A new dialog each time: it must not keep what was left without saving.
  const [openings, setOpenings] = useState(0);
  return {
    edit: () => {
      setOpenings((n) => n + 1);
      setOpen(true);
    },
    dialog: <EditAccountDialog key={openings} user={user} start={start} open={open} onOpenChange={setOpen} />,
  };
}

/**
 * From the profile, the picture alone at first, since it is what people come to play with. "Account" unfolds the rest beside it, or under it on a phone,
 * and folds it again: what was typed there is kept, but only what shows is saved.
 */
function EditAccountDialog({ user, start, ...dialog }: { user: User; start: Start; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [whole, setWhole] = useState(start === "account");
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [password, setPassword] = useState("");
  const picture = useDrawing(user);
  const newEmail = email.trim().toLowerCase() !== user.email;
  const renamed = whole && (username.trim() !== user.username || newEmail);
  const saveAccount = useProfileMutation(() =>
    api.updateMe({ username: username.trim(), ...(newEmail && { email: email.trim(), current_password: password }) }),
  );
  const savePicture = useProfileMutation(() => api.chooseAvatar(picture.code));
  const save = useMutation({
    mutationFn: async () => {
      // The account first: it is the one that may be refused, and then nothing is saved.
      if (renamed) await saveAccount.mutateAsync();
      if (picture.isChanged) await savePicture.mutateAsync();
    },
  });
  // On a phone, what unfolds is under the picture, out of sight.
  const showFields = useCallback((fields: HTMLDivElement | null) => {
    if (fields && !window.matchMedia("(min-width: 48rem)").matches) fields.scrollIntoView({ behavior: "smooth" });
  }, []);
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(undefined, {
      onSuccess: () => {
        dialog.onOpenChange(false);
        toast.success(t(renamed ? "Account saved" : "Picture saved"));
      },
    });
  };
  return (
    <Dialog
      {...dialog}
      title={t(whole ? "Your account" : "Your picture")}
      wide={whole}
      action={
        start === "picture" && (
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={whole}
            onClick={() => {
              save.reset();
              setWhole(!whole);
            }}
          >
            {t("Account")} <ChevronDownIcon className={cn("transition-transform", whole ? "rotate-180 md:rotate-90" : "md:-rotate-90")} aria-hidden />
          </Button>
        )
      }
    >
      <form onSubmit={onSubmit} className={cn("grid gap-x-10 gap-y-6", whole && "md:grid-cols-[25rem_minmax(0,1fr)]")}>
        {/* Its width is held: it would swell while the window narrows. */}
        <div className="min-w-0 md:w-100">
          <PictureEditor drawing={picture} />
        </div>
        {whole && (
          <div
            ref={start === "picture" ? showFields : undefined}
            className={cn("flex min-w-0 flex-col gap-5", start === "picture" && "animate-in fill-mode-backwards delay-100 duration-300 fade-in")}
          >
            <Field label={t("Name")} name="name" autoComplete="nickname" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={MAX_NAME_LENGTH} required />
            <Field label={t("Email")} name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            {/* The same place for both: one password at a time. */}
            {newEmail ? (
              <Field
                label={t("Current password")}
                hint={t("To confirm your new email.")}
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
        )}
        {/* On a phone, it stays in sight while the picture changes, with what went wrong. */}
        <div className="sticky -bottom-6 -mx-6 -mb-6 flex flex-col gap-3 bg-popover px-6 pt-3 pb-6 md:static md:col-span-full md:m-0 md:p-0">
          {save.error && <ErrorText>{save.error.message}</ErrorText>}
          <DialogFooter>
            <Button type="submit" busy={save.isPending} disabled={!(renamed || picture.isChanged) || (whole && !username.trim())}>
              {t("Save")}
            </Button>
          </DialogFooter>
        </div>
      </form>
    </Dialog>
  );
}
