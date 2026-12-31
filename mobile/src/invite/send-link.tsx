import type { Playlist } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { inviteLinkQuery } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Deed } from "@/design/deed";
import { say } from "@/design/message";
import { OnOff } from "@/design/on-off";
import { Row } from "@/design/row";
import { StepHead } from "@/design/step-head";
import { SIDE } from "@/design/theme";
import { useNotices } from "@/device/notices";
import { sendInvite } from "@/invite/link";

/** What someone receives, before the menu of the system: anyone can answer it. */
export function SendLink({ playlist, onBack }: { playlist: Playlist; onBack: () => void }) {
  const [befriends, setBefriends] = useState(true);
  const [isSent, setSent] = useState(false);
  const { permission, ask: askNotices } = useNotices();
  const { data: link } = useQuery({ ...inviteLinkQuery(playlist.playlist_id, befriends), retry: false });
  return (
    <View style={styles.sheet}>
      <StepHead title={t("Send a link")} onBack={onBack} />
      <Row before={<Cover url={playlist.picture_med} size={54} corner={6} />} title={playlist.title} detail={t("No account needed to answer")} />
      <OnOff title={t("Offer to be friends")} detail={t("Whoever starts from the link becomes your friend, once they have an account.")} value={befriends} onChange={setBefriends} />
      <View style={styles.side}>
        <Button title={t("Send")} isBusy={!link} onPress={() => link && void sendInvite(link.token, playlist).then(setSent)} />
      </View>
      {isSent && permission === "unasked" && <Deed icon="bell" title={t("Tell me when they answer")} onPress={() => void askNotices().then((agreed) => agreed && say(t("You will know at once. The rest is in the settings")))} />}
    </View>
  );
}

const styles = StyleSheet.create({ sheet: { paddingTop: 30, paddingBottom: 6, gap: 12 }, side: { paddingHorizontal: SIDE } });
