import { session } from "@choosy/shared/api";
import { player } from "@/lib/player";
import { forgetRecent } from "@/lib/recent";

/** The preview stops with the session: the landing page has no player to pause it. */
export function signOut() {
  player.stop();
  forgetRecent();
  session.clear();
}
