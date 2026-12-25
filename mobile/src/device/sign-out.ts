import { session } from "@choosy/shared/api";
import { player } from "@/device/player";
import { persister, queries } from "@/device/queries";

/** The preview stops with the session, and nothing of an account stays on the phone for the next one. */
export function signOut() {
  player.stop();
  session.clear();
}

session.subscribe(() => {
  if (session.get() !== null) return;
  queries.clear();
  void persister.removeClient();
});
