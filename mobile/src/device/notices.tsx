import { api, session } from "@choosy/shared/api";
import { useIsSignedIn, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import * as Application from "expo-application";
import * as Notifications from "expo-notifications";
import { useRouter, type Href } from "expo-router";
import { useEffect } from "react";
import { Linking } from "react-native";
import { say } from "@/design/message";
import { screenAt } from "@/device/addresses";
import { queries } from "@/device/queries";

// The app is open: the notice shows all the same, over the screen.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** "unasked" until the question of the system, which it only asks once. */
type Permission = "unasked" | "yes" | "no";
const permissionQuery = {
  queryKey: ["notices"],
  queryFn: async (): Promise<Permission> => {
    const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
    return granted ? "yes" : canAskAgain ? "unasked" : "no";
  },
  // Changed in the settings of the phone, while the app was behind.
  staleTime: 0,
};

/** What this phone is called by the server, as long as someone is signed in. */
let mine: string | undefined;

/** The server knows where to tell whoever is signed in what others did. */
async function register() {
  try {
    const { data } = await Notifications.getDevicePushTokenAsync();
    if (typeof data !== "string" || session.get() === null) return;
    mine = data;
    await api.rememberDevice(data, (await Application.getIosPushNotificationServiceEnvironmentAsync()) === "development");
  } catch {
    // Sent again at the next opening.
  }
}

/** Before signing out: the next one here is not told what is for someone else. */
export function silence() {
  if (mine) void api.forgetDevice(mine).catch(() => undefined);
  mine = undefined;
}

export function useNotices() {
  const { data: permission } = useQuery(permissionQuery);
  return {
    permission,
    /** Asks, or opens the settings of the phone once the answer can only change there. */
    ask: async () => {
      if (permission !== "unasked") return void Linking.openSettings();
      const { granted } = await Notifications.requestPermissionsAsync();
      queries.setQueryData(permissionQuery.queryKey, granted ? "yes" : "no");
      if (granted) say("You will know at once");
    },
  };
}

/** Opens what a notice talks about, and keeps the server informed of where this phone is. */
export function Notices() {
  const router = useRouter();
  const isSignedIn = useIsSignedIn();
  const { data: me } = useMe();
  const { data: permission } = useQuery({ ...permissionQuery, enabled: isSignedIn });
  // A guest has no friend and sends no link.
  const id = permission === "yes" && me?.is_guest === false ? me.user_id : undefined;
  useEffect(() => {
    if (id !== undefined) void register();
  }, [id]);

  const pressed = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const path = pressed?.notification.request.content.data?.path;
    if (!isSignedIn || typeof path !== "string") return;
    Notifications.clearLastNotificationResponse();
    void queries.invalidateQueries();
    const screen = screenAt(path);
    // One of the five pages is already there, under what is open.
    if (screen.startsWith("/?")) router.dismissTo(screen as Href);
    else {
      // As for a link: not inside the card of the duels.
      if (router.canDismiss()) router.dismissAll();
      router.push(screen as Href);
    }
  }, [pressed, isSignedIn, router]);

  useEffect(() => {
    // What it talks about is new on the screens too.
    const heard = Notifications.addNotificationReceivedListener(() => void queries.invalidateQueries());
    return () => heard.remove();
  }, []);
  return null;
}
