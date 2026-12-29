import { useLine, type Answerable } from "@choosy/shared/duel-line";
import { t } from "@choosy/shared/i18n";
import kept from "expo-sqlite/kv-store";
import { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { feel } from "@/device/feel";
import type { Side } from "@/duel/card";
import { strongTip } from "@/duel/strong-tip";

/** How long an answer stays on its card, in ms: the cover chosen becomes whole, or is struck, and leaves. The next swipe does not wait for it. */
const RESULT = 280;
const STRONG_RESULT = 560;
/** The very first one: time to read which song was chosen. */
const FIRST_RESULT = 1700;

const LEARNT = "duel-learnt";
let isLearnt = kept.getItemSync(LEARNT) !== null;

/**
 * What a finger does to the duels of a line. `knows`: one has already chosen once, on this phone. `chosen`: the song of that very first
 * answer, while its result shows. `isTaste`: duels that are not kept, from before one knows the app.
 */
export function useAnswers(line: Answerable, { isTaste = false } = {}) {
  const { outcome } = useLine(line);
  const [knows, setKnows] = useState(isLearnt);
  const [first, setFirst] = useState<{ id: number; title: string }>();

  // The result goes by itself.
  const verdict = outcome?.verdict;
  const answeredId = outcome?.duel.id;
  const chosen = first && first.id === answeredId ? first.title : null;
  const isFirst = chosen !== null;
  useEffect(() => {
    if (answeredId === undefined || !verdict) return;
    if (verdict === "D") return line.goOn();
    const timer = setTimeout(line.goOn, isFirst ? FIRST_RESULT : verdict.endsWith("+") ? STRONG_RESULT : RESULT);
    return () => clearTimeout(timer);
  }, [answeredId, verdict, isFirst, line]);

  const choose = useCallback(
    (side: Side, isStrong: boolean) => {
      if (!isStrong) feel.touch();
      if (isStrong && !isTaste) strongTip.played();
      const { duel } = line.get();
      const chosen = duel && [duel.track_a, duel.track_b][side]!.track.title;
      if (!isLearnt) {
        isLearnt = true;
        kept.setItemSync(LEARNT, "yes");
        setKnows(true);
        if (duel && chosen) setFirst({ id: duel.id, title: chosen });
      }
      if (chosen) AccessibilityInfo.announceForAccessibility(isStrong ? t("{title}, much better", { title: chosen }) : chosen);
      line.decide(side ? (isStrong ? "B+" : "B") : isStrong ? "A+" : "A");
    },
    [line, isTaste],
  );
  return { knows, chosen, choose };
}
