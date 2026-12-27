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
    <Over title="Notifications">
      {permission && permission !== "yes" && (
        <View style={styles.off}>
          <Words quiet>{permission === "no" ? "They are off for Choosy in the settings of your phone." : "They are off. Choosy only writes when there is something to see."}</Words>
          <Button title={permission === "no" ? "Open the settings" : "Turn on"} onPress={() => void ask()} />
        </View>
      )}
      {permission === "yes" && (
        <>
          {me?.is_guest === false && <OnOff title="My friends" detail="A request, an answer, or a friend who ranks an album of yours" value={friends} onChange={(on) => noticeSwitches.set({ friends: on })} />}
          <OnOff title="My music" detail="A record almost won, your final to play, or the album of the week. At most one every three days." value={music} onChange={(on) => noticeSwitches.set({ music: on })} />
        </>
      )}
    </Over>
  );
}

const styles = StyleSheet.create({ off: { gap: 20, paddingHorizontal: SIDE } });
