import type { User } from "@choosy/shared/api";
import { useMyChange } from "@choosy/shared/changes";
import { t } from "@choosy/shared/i18n";
import { profilePath } from "@choosy/shared/profile-path";
import { isOpenToAll, OPEN_HOURS } from "@choosy/shared/visibility";
import { Alert } from "react-native";
import { shareLink } from "@/device/share";
import { SITE } from "@/device/site";

/** My page is about to be sent: when it is closed, whoever gets it would see a name only. It may open to everyone for a day, then closes by itself. */
export function useWhenOpen() {
  const change = useMyChange();
  return (me: User, send: () => void) => {
    if (isOpenToAll(me)) return send();
    Alert.alert(t("Your page is closed"), t("Whoever gets the link would only see your name and picture. You can open it to everyone for {n} hours: it closes by itself.", { n: OPEN_HOURS }), [
      { text: t("Open it for {n} hours", { n: OPEN_HOURS }), isPreferred: true, onPress: () => (change({ open_hours: OPEN_HOURS }), send()) },
      { text: t("Send it closed"), onPress: send },
      { text: t("Cancel"), style: "cancel" },
    ]);
  };
}

export function useSharePage() {
  const whenOpen = useWhenOpen();
  return (me: User) => whenOpen(me, () => void shareLink(`${SITE}${profilePath(me)}`, t("I rank music on Choosy. Do we hear the same thing?")));
}
