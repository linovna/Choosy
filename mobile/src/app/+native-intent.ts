import { screenAt } from "@/device/addresses";

/** A link of the site opens the screen of the app that shows the same thing. An error here would close the app. */
export function redirectSystemPath({ path }: { path: string }): string {
  try {
    return screenAt(path);
  } catch {
    return "/";
  }
}
