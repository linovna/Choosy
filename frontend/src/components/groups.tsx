import { UsersIcon } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { AvatarStack } from "@/components/avatar";
import { Cover } from "@/components/cover";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { SwitchField } from "@/components/ui/switch";
import { api, MAX_GROUP_NAME_LENGTH, type GroupCard, type GroupPage, type Playlist } from "@choosy/shared/api";
import { thumbnail } from "@choosy/shared/cover-size";
import { plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { useGroupMutation } from "@choosy/shared/queries";
import { groupPagePath } from "@/lib/groups";

/** A group in a list. The whole row leads to it. */
export function GroupRow({ group, onOpen }: { group: GroupCard; onOpen?: () => void }) {
  return (
    <li className="relative -mx-3 flex items-center gap-3 rounded-2xl px-3 py-2 transition-colors hover:bg-foreground/10">
      <GroupPicture music={group.music} className="size-12" />
      <div className="min-w-0 flex-1">
        <Link to={groupPagePath(group.code)} onClick={onOpen} className="block truncate font-medium after:absolute after:inset-0 after:rounded-2xl">
          {group.name}
        </Link>
        <p className="truncate text-sm text-muted-foreground">{[plural(group.nb_people, "member"), group.music?.title].filter(Boolean).join(", ")}</p>
      </div>
      <span aria-hidden>
        <AvatarStack people={group.people.slice(0, 3)} />
      </span>
    </li>
  );
}

/** The cover of the music it is about; for a group about all music, people. */
export function GroupPicture({ music, className }: { music: GroupCard["music"]; className?: string }) {
  if (music) return <Cover src={thumbnail(music.picture_med)} className={`${className ?? ""} rounded-lg`} />;
  return (
    <span className={`${className ?? ""} grid shrink-0 place-items-center rounded-lg bg-elevated text-muted-foreground`} aria-hidden>
      <UsersIcon className="size-1/2" />
    </span>
  );
}

interface GroupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** To change it. Without one, a group is made. */
  group?: GroupPage;
  /** The group is about this music only: a ranking of mine. */
  about?: Playlist;
}

/** Makes a group, or changes one. Opened again, it starts afresh. */
export function GroupDialog({ open, onOpenChange, group, about }: GroupDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={group ? t("Edit the group") : t("New group")}
      description={!group && (about ? t("Everyone ranks {title}, and your duels make one ranking.", { title: about.title }) : t("Everyone ranks on their side, and what you have in common makes one ranking."))}
    >
      {open && <GroupForm group={group} about={about} onDone={() => onOpenChange(false)} />}
    </Dialog>
  );
}

function GroupForm({ group, about, onDone }: Pick<GroupDialogProps, "group" | "about"> & { onDone: () => void }) {
  const [name, setName] = useState(group?.name ?? "");
  const [isOpen, setIsOpen] = useState(group?.is_open ?? true);
  const navigate = useNavigate();
  const save = useGroupMutation(() => {
    const body = { name: name.trim(), is_open: isOpen };
    return group ? api.updateGroup(group.code, body) : api.createGroup({ ...body, ...(about && { playlist_id: about.playlist_id }) });
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(undefined, {
      onSuccess: (saved) => {
        onDone();
        if (!group && saved) void navigate(groupPagePath(saved.code));
      },
    });
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <Field label={t("Name")} name="group" value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_GROUP_NAME_LENGTH} autoComplete="off" required />
      <SwitchField
        label={t("Open to everyone")}
        description={isOpen ? t("Anyone finds it and joins") : t("Only people with the link join")}
        checked={isOpen}
        onCheckedChange={setIsOpen}
      />
      {save.error && <ErrorText>{save.error.message}</ErrorText>}
      <DialogFooter>
        <Button type="submit" busy={save.isPending} disabled={!name.trim()}>
          {group ? t("Save") : t("Create the group")}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function GroupList({ label, groups, children }: { label: string; groups: GroupCard[]; children?: ReactNode }) {
  return (
    <ul aria-label={label}>
      {groups.map((group) => (
        <GroupRow key={group.code} group={group} />
      ))}
      {children}
    </ul>
  );
}
