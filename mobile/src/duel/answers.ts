import { useLine, type Answerable } from "@choosy/shared/duel-line";
import { t } from "@choosy/shared/i18n";
import kept from "expo-sqlite/kv-store";
import { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { feel } from "@/device/feel";
import type { Side } from "@/duel/card";

/** How long an answer stays on its card, in ms: the cover chosen becomes whole, or is struck, and leaves. The next swipe does not wait for it. */
const RESULT = 280;
const STRONG_RESULT = 560;

const LEARNT = "duel-learnt";
let isLearnt = kept.getItemSync(LEARNT) !== null;

/** What a finger does to the duels of a line. `knows`: one has already chosen once, on this phone. */
export function useAnswers(line: Answerable) {
  const { outcome } = useLine(line);
  const [knows, setKnows] = useState(isLearnt);

  // The result goes by itself.
  const verdict = outcome?.verdict;
  const answeredId = outcome?.duel.id;
  useEffect(() => {
    if (answeredId === undefined || !verdict) return;
    if (verdict === "D") return line.goOn();
    const timer = setTimeout(line.goOn, verdict.endsWith("+") ? STRONG_RESULT : RESULT);
    return () => clearTimeout(timer);
  }, [answeredId, verdict, line]);

  const choose = useCallback(
    (side: Side, isStrong: boolean) => {
      if (!isStrong) feel.touch();
      if (!isLearnt) {
        isLearnt = true;
        kept.setItemSync(LEARNT, "yes");
        setKnows(true);
      }
      const { duel } = line.get();
      const chosen = duel && [duel.track_a, duel.track_b][side]!.track.title;
      if (chosen) AccessibilityInfo.announceForAccessibility(isStrong ? t("{title}, much better", { title: chosen }) : chosen);
      line.decide(side ? (isStrong ? "B+" : "B") : isStrong ? "A+" : "A");
    },
    [line],
  );
  return { knows, choose };
}
