import { session } from "@/lib/api";
import { player } from "@/lib/player";

/** The preview stops with the session: the landing page has no player to pause it. */
export function signOut() {
  player.stop();
  session.clear();
}
