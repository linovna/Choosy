import type { GroupCard } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { Share } from "react-native";
import { SITE } from "@/device/site";

/** The share menu of the system, with the link that lets anyone in. */
export const inviteTo = ({ code, name, music }: Pick<GroupCard, "code" | "name" | "music">) =>
  Share.share({ message: `${music ? t("Rank {title} with us, in {name}.", { title: music.title, name }) : t("Join {name}: we rank music together.", { name })} ${SITE}/g/${encodeURIComponent(code)}` }).catch(() => undefined);
