import type { GroupMusic, GroupPage } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";

export const groupPagePath = (code: string) => `/groups/${encodeURIComponent(code)}`;
export const groupRankingsPath = (code: string) => `${groupPagePath(code)}/rankings`;
/** One of the rankings of a group. */
export const groupMusicPath = (code: string, { kind, deezer_id }: Pick<GroupMusic, "kind" | "deezer_id">) => `${groupPagePath(code)}/${kind}/${deezer_id}`;
/** The link that invites, for those who have no account too. */
export const joinUrl = (code: string) => `${window.location.origin}/g/${encodeURIComponent(code)}`;
/** Goes with the link. Whoever follows it starts with the latest music proposed. */
export const joinText = ({ name, proposed: [music] }: Pick<GroupPage, "name" | "proposed">) => (music ? t("Rank {title} with us, in {name}.", { title: music.title, name }) : t("Join {name}: we rank music together.", { name }));
