import type { GroupPage, Member } from "./api";
import { phrase, t } from "./i18n";

/** What a manager does that the others do not. */
export const MANAGING = phrase("They can edit and delete the group, remove people, and name other managers.");

/** Said to someone who leaves. The server names the next manager. */
export const leavingText = (group: GroupPage) =>
  [
    t("Your duels leave its rankings too, their past included. You keep your own."),
    group.role === "manager" && !hasOtherManagers(group) && t("The member who joined first will manage the group."),
  ]
    .filter(Boolean)
    .join(" ");

/** Under the name of a member. */
export const roleText = (member: Member, isMe: boolean) => (isMe ? (member.is_manager ? t("You, manager") : t("You")) : member.is_manager ? t("Manager") : undefined);

/** What someone who manages the group may do with a member, themselves included. */
export function powersOver(group: GroupPage, member: Member, isMe: boolean) {
  const manages = group.role === "manager";
  return {
    canName: manages && !member.is_manager && !member.is_guest,
    canUnname: manages && member.is_manager && (!isMe || hasOtherManagers(group)),
    canRemove: manages && !isMe,
  };
}

const hasOtherManagers = ({ members }: GroupPage) => members.filter((m) => m.is_manager).length > 1;
