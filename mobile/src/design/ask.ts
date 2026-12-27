import { t } from "@choosy/shared/i18n";
import { Alert } from "react-native";

interface Question {
  title: string;
  /** What would be lost, or what stays. */
  detail?: string;
  /** What the button does, in a verb. */
  yes: string;
}

/** Asks before what cannot be undone, as the system does. */
export function ask({ title, detail, yes }: Question, onYes: () => void) {
  Alert.alert(title, detail, [
    { text: t("Cancel"), style: "cancel" },
    { text: yes, style: "destructive", onPress: onYes },
  ]);
}
