import { session } from "@choosy/shared/api";
import { forgetAnswers } from "@/device/answers";
import { silence } from "@/device/notices";
import { outbox } from "@/device/outbox";
import { player } from "@/device/player";
import { forgetQueries, queries } from "@/device/queries";
import { forgetRecent } from "@/device/recent";
import { willCome } from "@/music/coming";

/** The preview stops with the session, and nothing of an account stays on the phone for the next one. */
export function signOut() {
  player.stop();
  outbox.clear();
  silence();
  session.clear();
}

/** Someone comes in place of whoever was here, a guest for instance: nothing of theirs is left. */
export function enter(token: string) {
  player.stop();
  outbox.clear();
  silence({ keepsChoices: true });
  forgetAnswers();
  forgetRecent();
  willCome([]);
  session.set(token);
  queries.getMutationCache().clear();
  queries.removeQueries({ type: "inactive" });
  // The pages stay open underneath. Cleared, the cache would forget them, and they would go on showing whoever was here.
  void queries.resetQueries();
}

session.subscribe(() => {
  if (session.get() !== null) return;
  forgetQueries();
  forgetRecent();
  willCome([]);
});
