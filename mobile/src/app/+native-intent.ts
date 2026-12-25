import { router } from "expo-router";
import { screenAt } from "@/device/addresses";

/** A link of the site opens the screen of the app that shows the same thing. An error here would close the app. */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  try {
    // The duels are a card over the pages: a screen opened from there would be drawn inside it.
    if (!initial && router.canDismiss()) router.dismissAll();
    return screenAt(path);
  } catch {
    return "/";
  }
}
