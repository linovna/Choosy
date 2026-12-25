import type { Playlist, RankedTrack } from "@choosy/shared/api";
import { isNearRecord, rankingLine, useLine, type LineAnswer } from "@choosy/shared/duel-line";
import { tracksQuery, usePlaylist } from "@choosy/shared/queries";
import { duelsLeft, PODIUM_FROM, recordOf } from "@choosy/shared/ranking";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { metals } from "@/design/theme";
import { Words } from "@/design/words";
import { EyesWon, useEyesWon } from "@/duel/eyes-won";
import { Climb, climbOf, Goal } from "@/duel/goal";
import { lineOf } from "@/duel/lines";
import { RecordWon } from "@/duel/record-won";
import { nameOf } from "@/records/names";
import { Rest } from "@/duel/rest";
import { DuelScreen } from "@/duel/screen";
import { plural } from "@choosy/shared/format";

export default function Duel() {
  const id = Number(useLocalSearchParams<"/duel/[id]">().id);
  return <DuelOf key={id} id={id} />;
}

function DuelOf({ id }: { id: number }) {
  const [line] = useState(() => lineOf(rankingLine(id)));
  const { duel, isPaused, outcome, won } = useLine(line);
  const { data: playlist } = usePlaylist(id);
  const { data: rows } = useQuery(tracksQuery(id));
  const [hasWon, setHasWon] = useState(false);
  const eyes = useEyesWon(hasWon && !won);

  // A record is near: the pause would only delay it.
  const goesOn = isPaused && isNearRecord(playlist);
  useEffect(() => {
    if (goesOn) line.keepGoing();
  }, [goesOn, line]);

  const over =
    won && !outcome ? (
      <RecordWon
        {...won}
        onKeepGoing={() => {
          line.celebrated();
          setHasWon(true);
        }}
      />
    ) : eyes ? (
      <EyesWon {...eyes} />
    ) : isPaused && !goesOn && playlist ? (
      <Rest playlist={playlist} onKeepGoing={line.keepGoing} />
    ) : null;

  return (
    <DuelScreen
      line={line}
      title={
        <Words kind="strong" numberOfLines={1} accessibilityRole="header">
          {playlist?.title}
        </Words>
      }
      about={duel && playlist && rows && stakesOf(playlist, rows, [duel.track_a.track.track_id, duel.track_b.track.track_id])}
      under={(answer) => playlist && <Under playlist={playlist} rows={rows} answer={answer} />}
      hasArtists={playlist?.kind !== "album"}
      cover={playlist?.picture_med}
      over={over}
    />
  );
}

/** What makes a duel more than another one, never which of the two is ahead. */
function stakesOf(playlist: Playlist, rows: RankedTrack[], pair: number[]) {
  if (playlist.placement_progress < PODIUM_FROM) return null;
  const first = Math.min(5, Math.max(3, Math.round(rows.length / 4)));
  const areAmong = (count: number) => pair.every((trackId) => rows.slice(0, count).some((row) => row.track.track_id === trackId));
  return areAmong(2) ? "First place at stake" : areAmong(first) ? "Two of your favourites" : null;
}

function Under({ playlist, rows, answer }: { playlist: Playlist; rows: RankedTrack[] | undefined; answer: LineAnswer | null }) {
  // The ranking as it was before the answer, to see from where its winner comes.
  const [before, setBefore] = useState<{ duel: number; rows: RankedTrack[] } | null>(null);
  if (answer && rows && before?.duel !== answer.duel.id) setBefore({ duel: answer.duel.id, rows });
  const { record, next, progress } = recordOf(playlist);
  if (answer?.change && before && rows && playlist.placement_progress >= PODIUM_FROM) {
    const side = answer.verdict.startsWith("A") ? answer.duel.track_a : answer.verdict.startsWith("B") ? answer.duel.track_b : null;
    const climb = side && climbOf(before.rows, rows, side.track.track_id);
    if (climb) return <Climb key={answer.duel.id} {...climb} />;
  }
  return (
    <Goal
      record={record}
      done={progress}
      words={
        next ? (
          <>
            {plural(duelsLeft(playlist), "duel")} to <Words kind="strong" style={{ color: metals[next.name] }}>{next.name}</Words>
          </>
        ) : (
          record && nameOf(record)
        )
      }
    />
  );
}
