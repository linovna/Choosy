import { t } from "@choosy/shared/i18n";
import Constants from "expo-constants";
import { Linking } from "react-native";
import { Button } from "@/design/button";
import { Words } from "@/design/words";
import { useIsOutdated } from "@/device/outdated";
import { Stage } from "@/duel/stage";

/** Over everything, once the server does not know this version any more: nothing here would work. */
export function Update({ store = Constants.expoConfig?.ios?.appStoreUrl }: { /** Its page in the App Store. */ store?: string }) {
  if (!useIsOutdated()) return null;
  return (
    <Stage actions={store && <Button title={t("Update")} kind="white" onPress={() => void Linking.openURL(store)} />}>
      <Words kind="title">{t("Time to update")}</Words>
      <Words quiet style={{ textAlign: "center" }}>
        {t("This version of Choosy is too old to go on. Your rankings are safe: you find them in the new one.")}
      </Words>
    </Stage>
  );
}
