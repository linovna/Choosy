import { t } from "@choosy/shared/i18n";
import { toast } from "sonner";
import type { PutAway } from "@choosy/shared/api";
import { usePutAway } from "@choosy/shared/queries";

/** What I no longer want to be suggested. `dismiss` asks nothing first: for a while, one press brings it back. */
export function useDismiss() {
  const { isAway, isKnown, putAway, bringBack } = usePutAway((error) => toast.error(error.message));
  const dismiss = (kind: PutAway["kind"], target_id: number, friend_id = 0) => {
    const what = { kind, target_id, friend_id };
    putAway(what);
    toast(t("Not suggested again"), { action: { label: t("Undo"), onClick: () => bringBack(what) } });
  };
  return { isAway, isKnown, dismiss };
}
