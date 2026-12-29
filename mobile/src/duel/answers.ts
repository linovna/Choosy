import { useLine, type Answerable } from "@choosy/shared/duel-line";
import { t } from "@choosy/shared/i18n";
import { useCallback, useEffect } from "react";
import { AccessibilityInfo } from "react-native";
import { feel } from "@/device/feel";
import type { Side } from "@/duel/card";
import { lessons, useConfirmed, useKnows } from "@/duel/lessons";
import { strongTip } from "@/duel/strong-tip";

/** How long an answer stays on its card, in ms: the cover chosen becomes whole, or is struck, and leaves. The next swipe does not wait for it. */
const RESULT = 280;
const STRONG_RESULT = 560;
/** The very first ones: time to see which cover is left, and to read its name. */
const CONFIRMED_RESULT = 2400;

/**
 * What a finger does to the duels of a line. `knows`: one has already chosen once, on this phone. `chosen`: the song of the
 * answer that is confirmed, one of the very first ones, while its result shows.
 */
export function useAnswers(line: Answerable) {
  const { outcome } = useLine(line);
  const knows = useKnows();
  const confirmed = useConfirmed();

  // The result goes by itself.
  const verdict = outcome?.verdict;
  const answeredId = outcome?.duel.id;
  const chosen = confirmed && confirmed.id === answeredId ? confirmed.title : null;
  const isConfirmed = chosen !== null;
  useEffect(() => {
    if (answeredId === undefined || !verdict) return;
    if (verdict === "D") return line.goOn();
    const timer = setTimeout(line.goOn, isConfirmed ? CONFIRMED_RESULT : verdict.endsWith("+") ? STRONG_RESULT : RESULT);
    return () => clearTimeout(timer);
  }, [answeredId, verdict, isConfirmed, line]);

  const choose = useCallback(
    (side: Side, isStrong: boolean) => {
      if (!isStrong) feel.touch();
      const { duel } = line.get();
      const chosen = duel && [duel.track_a, duel.track_b][side]!.track.title;
      if (duel && chosen) lessons.chose(duel.id, chosen);
      if (isStrong) strongTip.played();
      if (chosen) AccessibilityInfo.announceForAccessibility(isStrong ? t("{title}, much better", { title: chosen }) : chosen);
      line.decide(side ? (isStrong ? "B+" : "B") : isStrong ? "A+" : "A");
    },
    [line],
  );
  return { knows, chosen, choose };
}
