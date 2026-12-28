import type { Playlist, RecordName } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { inviteIn as tokenIn } from "@choosy/shared/kinds";
import { goalOf } from "@choosy/shared/record-names";
import { Share } from "react-native";
import { SITE } from "@/device/site";

export const linkTo = (token: string) => `${SITE}/i/${encodeURIComponent(token)}`;

/**
 * The share menu of the system, with a link to rank the same music, and whether it was sent. `record`: the one just won. `picture`: the file that
 * shows it.
 */
export async function sendInvite(token: string, { title, kind, artist }: Pick<Playlist, "title" | "kind" | "artist">, record?: RecordName, picture?: string): Promise<boolean> {
  const won = record && t("{record} on {title}. Would you agree with my ranking?", { record: goalOf(record), title });
  const what = won
    ? won[0]!.toUpperCase() + won.slice(1)
    : kind === "album" && artist
      ? t("I ranked {title} by {artist}. Would you agree?", { title, artist })
      : t("I ranked {title}. Would you agree?", { title });
  return Share.share({ message: `${what} ${linkTo(token)}`, url: picture }).then(({ action }) => action === Share.sharedAction, () => false);
}

/** The invitation in a text that someone pasted, if it is one of this site. */
export const inviteIn = (text: string) => tokenIn(text, SITE.replace(/^https?:\/\//, ""));
