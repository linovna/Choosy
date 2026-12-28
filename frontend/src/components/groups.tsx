import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { Avatar, AvatarCircle } from "@/components/avatar";
import { FriendPicker, useClosestFriends } from "@/components/friend-picker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { SwitchField } from "@/components/ui/switch";
import { api, MAX_GROUP_NAME_LENGTH, type GroupCard, type GroupInvited, type GroupPage, type Person, type Playlist } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { chosenNames } from "@choosy/shared/groups";
import { t } from "@choosy/shared/i18n";
import { useGroupInvites, useGroupMutation, usePutGroupInviteAway } from "@choosy/shared/queries";
import { groupPagePath } from "@/lib/groups";

/** A group in a list. The whole row leads to it. */
export function GroupRow({ group, onOpen }: { group: GroupCard; onOpen?: () => void }) {
  return (
    <li className="relative -mx-3 flex items-center gap-3 rounded-2xl px-3 py-2 transition-colors hover:bg-foreground/10">
      <AvatarCircle people={group.people} className="size-12" />
      <div className="min-w-0 flex-1">
        <Link to={groupPagePath(group.code)} onClick={onOpen} className="block truncate font-medium after:absolute after:inset-0 after:rounded-2xl">
          {group.name}
        </Link>
        <p className="truncate text-sm text-muted-foreground">{plural(group.nb_people, "member")}</p>
      </div>
    </li>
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

interface WindowProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Makes a group: its people, then its name. Without a friend to choose, its name alone. Opened again, it starts afresh. */
export function NewGroupDialog({ open, onOpenChange }: WindowProps) {
  const friends = useClosestFriends(open);
  const [people, setPeople] = useState<Person[]>([]);
  const [isNaming, setNaming] = useState(false);
  const change = (isOpen: boolean) => {
    onOpenChange(isOpen);
    if (isOpen) return;
    setPeople([]);
    setNaming(false);
  };
  const isAlone = friends?.length === 0;
  if (isNaming || isAlone)
    return (
      <Dialog open={open} onOpenChange={change} title={t("Its name")} onBack={isAlone ? undefined : () => setNaming(false)}>
        <GroupForm people={people} onDone={() => change(false)} />
      </Dialog>
    );
  return (
    <Dialog open={open} onOpenChange={change} title={t("Who is in the group?")}>
      <GroupPeople friends={friends ?? []} chosen={people} onChange={setPeople} onNext={() => setNaming(true)} />
    </Dialog>
  );
}

/** The first step. */
export function GroupPeople({ friends, chosen, onChange, onNext }: { friends: Person[]; chosen: Person[]; onChange: (chosen: Person[]) => void; onNext: () => void }) {
  return (
    <>
      <FriendPicker friends={friends} chosen={chosen} onChange={onChange} />
      <Button size="lg" variant={chosen.length > 0 ? "primary" : "secondary"} onClick={onNext}>
        {chosen.length > 0 ? t("Continue") : t("Create without inviting")}
      </Button>
    </>
  );
}

export function EditGroupDialog({ open, onOpenChange, group }: WindowProps & { group: GroupPage }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t("Edit the group")}>
      {open && <GroupForm group={group} onDone={() => onOpenChange(false)} />}
    </Dialog>
  );
}

interface GroupFormProps {
  /** To change it. Without one, a group is made. */
  group?: GroupPage;
  /** Friends to invite in the new one. */
  people?: Person[];
  /** A ranking of mine: the first music proposed to the new one. */
  about?: Playlist;
  onDone: () => void;
}

/** The name of a group, and who finds it. A new one opens once it is made. */
export function GroupForm({ group, people = [], about, onDone }: GroupFormProps) {
  const [name, setName] = useState(group?.name ?? "");
  const [isOpen, setIsOpen] = useState(group?.is_open ?? true);
  const navigate = useNavigate();
  const save = useGroupMutation(() => {
    const body = { name: name.trim(), is_open: isOpen };
    if (group) return api.updateGroup(group.code, body);
    return api.createGroup({ ...body, ...(about && { playlist_id: about.playlist_id }), ...(people.length > 0 && { invite: people.map((p) => p.user_id) }) });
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
      <Field label={t("Name of the group")} name="group" value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_GROUP_NAME_LENGTH} autoComplete="off" autoFocus={!group} required />
      <SwitchField label={t("Open to everyone")} description={isOpen ? t("Anyone can find it.") : t("By invitation only.")} checked={isOpen} onCheckedChange={setIsOpen} />
      {save.error && <ErrorText>{save.error.message}</ErrorText>}
      <DialogFooter>
        <Button type="submit" size={group ? undefined : "lg"} busy={save.isPending} disabled={!name.trim()}>
          {group ? t("Save") : people.length > 0 ? t("Create and invite {names}", { names: chosenNames(people) }) : t("Create the group")}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** The groups that friends invite me to, each with both answers. Nobody is told that I put one away. */
export function GroupInvites() {
  const invites = useGroupInvites() ?? [];
  if (invites.length === 0) return null;
  return (
    <ul aria-label={t("They invite you")} className="mb-8 grid gap-3 lg:grid-cols-2">
      {invites.map((invite) => (
        <InviteCard key={invite.group.code} invite={invite} />
      ))}
    </ul>
  );
}

function InviteCard({ invite: { sender, group } }: { invite: GroupInvited }) {
  const navigate = useNavigate();
  const join = useGroupMutation(() => api.joinGroup(group.code));
  const away = usePutGroupInviteAway();
  const onError = (error: Error) => toast.error(error.message);
  const isBusy = join.isPending || away.isPending;
  return (
    <li className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-primary/20 p-3 sm:pl-4">
      <Link to={groupPagePath(group.code)} className="flex min-w-0 flex-1 basis-52 items-center gap-3 sm:gap-4">
        <Avatar person={sender} className="size-10 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{sender.username}</span>
          <span className="block truncate text-sm text-foreground/75">{t("Invites you to {group}", { group: group.name })}</span>
        </span>
      </Link>
      <span className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
        <Button variant="secondary" size="sm" disabled={isBusy} aria-label={t("Not now, {group}", { group: group.name })} onClick={() => away.mutate(group.code, { onError })}>
          {t("Not now")}
        </Button>
        <Button size="sm" disabled={isBusy} aria-label={t("Join {name}", { name: group.name })} onClick={() => join.mutate(undefined, { onError, onSuccess: () => void navigate(groupPagePath(group.code)) })}>
          {t("Join")}
        </Button>
      </span>
    </li>
  );
}
