import { t } from "@choosy/shared/i18n";
import { useMe } from "@choosy/shared/queries";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Group, SwitchLine } from "@/design/group";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useNotices } from "@/device/notices";
import { noticeSwitches, useNoticeSwitches } from "@/device/own-notices";
import { Over } from "@/pages/over";

/** What this phone may say, and nothing else decides it. */
export default function NotificationSettings() {
  const { data: me } = useMe();
  const { permission, ask } = useNotices();
  const { friends, music, day } = useNoticeSwitches();
  return (
    <Over title={t("Notifications")}>
      {permission && permission !== "yes" && (
        <View style={styles.off}>
          <Words quiet>{t(permission === "no" ? "They are off for Choosy in the settings of your phone." : "They are off. Choosy only writes when there is something to see.")}</Words>
          <Button title={t(permission === "no" ? "Open the settings" : "Turn on")} onPress={() => void ask()} />
        </View>
      )}
      {permission === "yes" && (
        <Group>
          {me?.is_guest === false && <SwitchLine title={t("My friends")} detail={t("Requests, answers, new rankings")} isOn={friends} onChange={(on) => noticeSwitches.set({ friends: on })} />}
          <SwitchLine title={t("My music")} detail={t("Records, final, album of the week")} isOn={music} onChange={(on) => noticeSwitches.set({ music: on })} />
          <SwitchLine title={t("My duels of the day")} detail={t("Once, when a streak is going on")} isOn={day} onChange={(on) => noticeSwitches.set({ day: on })} />
        </Group>
      )}
    </Over>
  );
}

const styles = StyleSheet.create({ off: { gap: 20, paddingHorizontal: SIDE } });
