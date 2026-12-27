import { useQuery } from "@tanstack/react-query";
import { LinkIcon, ShareIcon } from "lucide-react";
import { SendButton } from "@/components/send-button";
import type { Button } from "@/components/ui/button";
import { hasShareMenu, inviteText, inviteUrl } from "@/lib/invites";
import { t } from "@choosy/shared/i18n";
import { profilePath } from "@choosy/shared/profile-path";
import { inviteLinkQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
import { further } from "@choosy/shared/ranking";
import type { ComponentProps } from "react";

/** For someone who is not on Choosy yet: they rank what I ranked best, without an account, then we compare. */
export function Challenge({ ...props }: Pick<ComponentProps<typeof Button>, "variant" | "size" | "className">) {
  const { data: me } = useMe();
  const { data: playlists } = useQuery(playlistsQuery);
  const best = playlists?.filter((p) => p.role === "owner" && p.nb_comparisons > 0).sort(further)[0];
  const { data: link, isError } = useQuery({ ...inviteLinkQuery(best?.playlist_id ?? 0, true), enabled: best !== undefined, retry: false });
  if (!me) return null;
  // Not enough duels for a link yet: my page is a start.
  const page = { text: t("I rank music on Choosy. Do we hear the same thing?"), url: window.location.origin + profilePath(me) };
  const message = best && link ? { text: inviteText(best), url: inviteUrl(link.token) } : playlists && (!best || isError) ? page : null;
  return (
    <SendButton {...props} icon={hasShareMenu() ? <ShareIcon /> : <LinkIcon />} copied={t("Link copied")} message={message}>
      {t("Challenge someone else")}
    </SendButton>
  );
}
