import type { GroupPage } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { friendsQuery, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Share } from "react-native";
import { SITE } from "@/device/site";

/** The share menu of the system, with the link that lets anyone in. */
export function sendGroupLink({ code, name, proposed: [music] }: Pick<GroupPage, "code" | "name" | "proposed">) {
  const what = music ? t("Rank {title} with us, in {name}.", { title: music.title, name }) : t("Join {name}: we rank music together.", { name });
  return Share.share({ message: `${what} ${SITE}/g/${encodeURIComponent(code)}` }).catch(() => undefined);
}

/** Brings people in: my friends who are not there, or the link at once when there is none. */
export function useInviteTo(group: GroupPage | undefined): () => void {
  const router = useRouter();
  const { data: me } = useMe();
  const { data } = useQuery({ ...friendsQuery, enabled: me?.is_guest === false });
  const inIt = new Set(group?.members.map((m) => m.user_id));
  const hasSomeone = data?.friends.some((friend) => !inIt.has(friend.user_id)) ?? false;
  return () => {
    if (!group) return;
    if (hasSomeone) router.push({ pathname: "/group/[code]/invite", params: { code: group.code } });
    else void sendGroupLink(group);
  };
}
