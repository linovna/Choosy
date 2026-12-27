import type { GroupCard, GroupMusic } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";

export const groupPagePath = (code: string) => `/groups/${encodeURIComponent(code)}`;
/** One of the rankings of a group about all music. */
export const groupMusicPath = (code: string, { kind, deezer_id }: Pick<GroupMusic, "kind" | "deezer_id">) => `${groupPagePath(code)}/${kind}/${deezer_id}`;
/** The link that invites, for those who have no account too. */
export const joinUrl = (code: string) => `${window.location.origin}/g/${encodeURIComponent(code)}`;
/** Goes with the link. */
export const joinText = ({ name, music }: Pick<GroupCard, "name" | "music">) => (music ? t("Rank {title} with us, in {name}.", { title: music.title, name }) : t("Join {name}: we rank music together.", { name }));
