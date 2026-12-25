import { useLine, type Answerable } from "@choosy/shared/duel-line";
import kept from "expo-sqlite/kv-store";
import { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { feel } from "@/device/feel";
import type { Side } from "@/duel/card";

/** How long the result stays, in ms, for whoever does not swipe before: time to read it, and to say "much better". */
const RESULT = 1100;
const STRONG_RESULT = 1200;

const LEARNT = "duel-learnt";
let isLearnt = kept.getItemSync(LEARNT) !== null;

/** What a finger does to the duels of a line. `knows`: one has already chosen once, on this phone. */
export function useAnswers(line: Answerable) {
  const { outcome } = useLine(line);
  const [knows, setKnows] = useState(isLearnt);

  // The result goes by itself. "Much better" starts its time again.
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
      if (chosen) AccessibilityInfo.announceForAccessibility(isStrong ? `${chosen}, much better` : chosen);
      line.decide(side ? (isStrong ? "B+" : "B") : isStrong ? "A+" : "A");
    },
    [line],
  );
  const insist = useCallback(() => {
    const isDone = line.insist();
    if (isDone) feel.choice();
    return isDone;
  }, [line]);
  return { knows, choose, insist };
}
