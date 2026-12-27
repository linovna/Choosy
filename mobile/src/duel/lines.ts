import { DuelLine, rankingLine, type LineSource } from "@choosy/shared/duel-line";
import { session } from "@choosy/shared/api";
import { duelTools } from "@/device/duel-tools";
import { outbox } from "@/device/outbox";
import { queries } from "@/device/queries";

/** For this long, in ms, the duels that were ready when one left are there at once when one comes back. */
const FRESH = 20 * 60_000;
const lines = new Map<string, { line: DuelLine; at: number }>();

/** The duels of a ranking, of a mix or of the final, as they were left. */
export function lineOf(source: LineSource): DuelLine {
  const known = lines.get(source.name);
  const line = known && Date.now() - known.at < FRESH ? known.line : new DuelLine(source, { ...duelTools, client: queries, outbox });
  lines.set(source.name, { line, at: Date.now() });
  return line;
}

/** The duels ready for a ranking that one played a moment ago. */
export const readyFor = (playlistId: number) => lines.get(rankingLine(playlistId).name)?.line.waiting({ playlist_id: playlistId }) ?? [];

session.subscribe(() => session.get() === null && lines.clear());
