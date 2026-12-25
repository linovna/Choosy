import type { Playlist, RecordName } from "@choosy/shared/api";
import { Share } from "react-native";
import { SITE } from "@/device/site";
import { nameOf } from "@/records/names";

export const linkTo = (token: string) => `${SITE}/i/${encodeURIComponent(token)}`;

/**
 * The share menu of the system, with a link to rank the same music, and whether it was sent. `record`: the one just won. `picture`: the file that
 * shows it.
 */
export async function sendInvite(token: string, { title, kind, artist }: Pick<Playlist, "title" | "kind" | "artist">, record?: RecordName, picture?: string): Promise<boolean> {
  const what = record ? `${nameOf(record)} on ${title}. Would you agree with my ranking?` : `I ranked ${title}${kind === "album" && artist ? ` by ${artist}` : ""}. Would you agree?`;
  return Share.share({ message: `${what} ${linkTo(token)}`, url: picture }).then(({ action }) => action === Share.sharedAction, () => false);
}

const INVITE = /\/i\/([\w-]{8,64})\/?(?:\s|$)/;
/** The invitation in a text that someone pasted, if it is one of this site. */
export const inviteIn = (text: string) => (text.includes(SITE.replace(/^https?:\/\//, "")) ? INVITE.exec(text)?.[1] : undefined);
