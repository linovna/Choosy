import { useWaiting } from "@choosy/shared/queries";
import * as Notifications from "expo-notifications";
import { useEffect } from "react";
import { AppState } from "react-native";
import { useNoticeSwitches } from "@/device/own-notices";

/** The red number on the icon of the app: what waits inside. The server changes it while the app is closed. */
export function useIconBadge(isSignedIn: boolean) {
  const waiting = useWaiting();
  const { friends } = useNoticeSwitches();
  // Not known yet: it stays as it was.
  const count = !isSignedIn || !friends ? 0 : waiting && waiting.answers + waiting.people;
  useEffect(() => {
    if (count === undefined) return;
    const show = () => void Notifications.setBadgeCountAsync(count).catch(() => undefined);
    show();
    // What the server had written meanwhile may have been seen since, or taken back.
    const heard = AppState.addEventListener("change", (state) => state === "background" && show());
    return () => heard.remove();
  }, [count]);
}
