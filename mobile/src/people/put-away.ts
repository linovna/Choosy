import type { PutAway } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { usePutAway } from "@choosy/shared/queries";
import { say } from "@/design/message";
import { forgetUndo, offerUndo } from "@/design/undone";
import { feel } from "@/device/feel";

const failed = ({ message }: Error) => {
  forgetUndo();
  say(message);
};

/** What I no longer want to be suggested. `dismiss` asks nothing first: for a while, one touch brings it back. */
export function useDismiss() {
  const { isAway, isKnown, putAway, bringBack } = usePutAway(failed);
  const dismiss = (kind: PutAway["kind"], target_id: number, friend_id = 0) => {
    const what = { kind, target_id, friend_id };
    feel.touch();
    putAway(what);
    offerUndo(t("Not suggested again"), () => bringBack(what));
  };
  return { isAway, isKnown, dismiss };
}
