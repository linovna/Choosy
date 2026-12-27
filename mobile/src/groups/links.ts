import type { GroupCard } from "@choosy/shared/api";
import { Share } from "react-native";
import { SITE } from "@/device/site";

/** The share menu of the system, with the link that lets anyone in. */
export const inviteTo = ({ code, name, music }: Pick<GroupCard, "code" | "name" | "music">) =>
  Share.share({ message: `${music ? `Rank ${music.title} with us, in ${name}.` : `Join ${name}: we rank music together.`} ${SITE}/g/${encodeURIComponent(code)}` }).catch(() => undefined);
