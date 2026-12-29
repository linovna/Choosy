import type { GroupPage, GroupProposed, Member, Person } from "./api";
import { plural, tn } from "./format";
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

/** Where a music proposed to the group stands. */
export function proposedLine({ nb_people: ranked, is_ranked, by }: GroupProposed, { nb_people }: GroupPage, myId: number | undefined): string {
  if (ranked === 1 && is_ranked) return t("Only you so far");
  if (ranked > 0) return tn(ranked, "{n} of {people} ranked it", "{n} of {people} ranked it", { people: nb_people });
  if (!by) return t("Nobody ranked it yet");
  return by.user_id === myId ? t("Proposed by you") : t("Proposed by {name}", { name: by.username });
}

/** Under the name of someone invited who is not in the group. */
export const waitingText = ({ is_declined }: GroupPage["waiting"][number]) => (is_declined ? t("Invitation declined") : t("Invitation sent"));

/** The same under a face, where there is room for a word or two. */
export const waitingWord = ({ is_declined }: GroupPage["waiting"][number]) => (is_declined ? t("Declined") : t("Invited"));

/** Those who are chosen, on a button: two names at most. */
export function chosenNames(people: Person[]): string {
  const [first, second, ...others] = people.map((p) => p.username);
  if (others.length > 0) return plural(people.length, "friend");
  return first && second ? t("{first} and {second}", { first, second }) : (first ?? "");
}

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
