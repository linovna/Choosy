import { t } from "@choosy/shared/i18n";
import { useMe } from "@choosy/shared/queries";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { OnOff } from "@/design/on-off";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useNotices } from "@/device/notices";
import { noticeSwitches, useNoticeSwitches } from "@/device/own-notices";
import { Over } from "@/pages/over";

/** What this phone may say, and nothing else decides it. */
export default function NotificationSettings() {
  const { data: me } = useMe();
  const { permission, ask } = useNotices();
  const { friends, music } = useNoticeSwitches();
  return (
    <Over title={t("Notifications")}>
      {permission && permission !== "yes" && (
        <View style={styles.off}>
          <Words quiet>{t(permission === "no" ? "They are off for Choosy in the settings of your phone." : "They are off. Choosy only writes when there is something to see.")}</Words>
          <Button title={t(permission === "no" ? "Open the settings" : "Turn on")} onPress={() => void ask()} />
        </View>
      )}
      {permission === "yes" && (
        <>
          {me?.is_guest === false && <OnOff title={t("My friends")} detail={t("Requests, answers, new rankings")} value={friends} onChange={(on) => noticeSwitches.set({ friends: on })} />}
          <OnOff title={t("My music")} detail={t("Records, final, album of the week")} value={music} onChange={(on) => noticeSwitches.set({ music: on })} />
        </>
      )}
    </Over>
  );
}

const styles = StyleSheet.create({ off: { gap: 20, paddingHorizontal: SIDE } });
