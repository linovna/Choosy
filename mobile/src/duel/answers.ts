import { useLine, type Answerable } from "@choosy/shared/duel-line";
import { t } from "@choosy/shared/i18n";
import { playlistsQuery } from "@choosy/shared/queries";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import { AccessibilityInfo } from "react-native";
import { feel } from "@/device/feel";
import type { Side } from "@/duel/card";
import { lessons, useConfirmed, useKnows } from "@/duel/lessons";
import { strongTip } from "@/duel/strong-tip";

/** How long an answer stays on its card, in ms: the cover chosen becomes whole, or is struck, and leaves. The next swipe does not wait for it. */
const RESULT = 280;
const STRONG_RESULT = 560;
/** The very first ones: time to see which cover is left, with its name. */
const CONFIRMED_RESULT = 2400;

/**
 * What a finger does to the duels of a line. `knows`: one has already chosen once, on this phone. `isWhole`: over the whole screen.
 * `isPractice`: the duels that explain it all, where nothing else is explained.
 */
export function useAnswers(line: Answerable, { isWhole = false, isPractice = false } = {}) {
  const client = useQueryClient();
  const { outcome } = useLine(line);
  const knows = useKnows();
  const confirmed = useConfirmed();

  // The result goes by itself.
  const verdict = outcome?.verdict;
  const answeredId = outcome?.duel.id;
  const isConfirmed = answeredId !== undefined && confirmed === answeredId;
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
      // Before this answer counts: nothing is explained while it is confirmed.
      if (isStrong && !isPractice) strongTip.played();
      if (duel) lessons.chose(duel.id, isWhole);
      if (isWhole && !isPractice) lessons.answered(isStrong ? "strong" : null, isYoung(client));
      if (chosen) AccessibilityInfo.announceForAccessibility(isStrong ? t("{title}, much better", { title: chosen }) : chosen);
      line.decide(side ? (isStrong ? "B+" : "B") : isStrong ? "A+" : "A");
    },
    [line, isWhole, isPractice, client],
  );
  /** The two buttons under the card. */
  const answer = useCallback(
    (verdict: "D" | "S") => {
      feel.touch();
      if (!isPractice) lessons.answered(verdict === "D" ? "equal" : null, isYoung(client));
      line.decide(verdict);
    },
    [line, isPractice, client],
  );
  return { knows, choose, answer };
}

/** In duels, all rankings together: until then, one is still finding out what there is. */
const YOUNG = 60;
function isYoung(client: QueryClient) {
  const playlists = client.getQueryData(playlistsQuery.queryKey);
  return playlists !== undefined && playlists.reduce((sum, p) => sum + (p.role === "viewer" ? 0 : p.nb_comparisons), 0) < YOUNG;
}
