import { api, session } from "@choosy/shared/api";
import { language, useLanguage } from "@choosy/shared/i18n";
import { useIsSignedIn, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import * as Application from "expo-application";
import * as Notifications from "expo-notifications";
import { useRouter, type Href } from "expo-router";
import { useEffect } from "react";
import { Linking } from "react-native";
import { screenAt } from "@/device/addresses";
import { useIconBadge } from "@/device/icon-badge";
import { forgetOwnNotices, noticeSwitches, noticeTouched, useNoticeSwitches, useOwnNotices } from "@/device/own-notices";
import { queries } from "@/device/queries";

// The app is open: the notice shows all the same, over the screen.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  // The number on the icon follows what the app shows: useIconBadge.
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
    const is_test = (await Application.getIosPushNotificationServiceEnvironmentAsync()) === "development";
    if (typeof data !== "string" || session.get() === null || !noticeSwitches.get().friends) return;
    mine = data;
    await api.rememberDevice({ token: data, is_test, utc_offset: -new Date().getTimezoneOffset(), language: language() });
  } catch {
    // Sent again at the next opening.
  }
}

/** The server no longer tells anything here. */
function unregister() {
  if (mine) void api.forgetDevice(mine).catch(() => undefined);
  mine = undefined;
}

/** Before signing out: the next one here is not told what is for someone else. A guest who signs in keeps what they chose. */
export function silence({ keepsChoices = false } = {}) {
  unregister();
  forgetOwnNotices({ keepsChoices });
}

export function useNotices() {
  const { data: permission } = useQuery(permissionQuery);
  return {
    permission,
    /** Asks, or opens the settings of the phone once the answer can only change there. True: it was just agreed. */
    ask: async (): Promise<boolean> => {
      if (permission !== "unasked") {
        void Linking.openSettings();
        return false;
      }
      const { granted } = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: true } });
      queries.setQueryData(permissionQuery.queryKey, granted ? "yes" : "no");
      return granted;
    },
  };
}

/** Opens what a notice talks about, and keeps the server informed of where this phone is. */
export function Notices() {
  const router = useRouter();
  const isSignedIn = useIsSignedIn();
  const { data: me } = useMe();
  const { data: permission } = useQuery({ ...permissionQuery, enabled: isSignedIn });
  const { friends } = useNoticeSwitches();
  const spoken = useLanguage();
  useOwnNotices();
  useIconBadge(isSignedIn);
  // A guest has no friend and sends no link.
  const id = permission === "yes" && me?.is_guest === false ? me.user_id : undefined;
  useEffect(() => {
    if (id === undefined) return;
    if (friends) void register();
    else unregister();
    // Said again in another language: what is told here follows it.
  }, [id, friends, spoken]);

  const pressed = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const path = pressed?.notification.request.content.data?.path;
    if (!isSignedIn || typeof path !== "string") return;
    Notifications.clearLastNotificationResponse();
    noticeTouched();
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
