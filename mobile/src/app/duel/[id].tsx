import type { Playlist, RankedTrack } from "@choosy/shared/api";
import { isNearRecord, rankingLine, useLine, type LineAnswer } from "@choosy/shared/duel-line";
import { tracksQuery, usePlaylist } from "@choosy/shared/queries";
import { duelsLeft, PODIUM_FROM, recordOf } from "@choosy/shared/ranking";
import { useQuery } from "@tanstack/react-query";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useEffect, useLayoutEffect, useState } from "react";
import { metals } from "@/design/theme";
import { Words } from "@/design/words";
import { EyesWon, useEyesWon } from "@/duel/eyes-won";
import { Climb, climbOf, Goal } from "@/duel/goal";
import { lineOf } from "@/duel/lines";
import { RecordWon } from "@/duel/record-won";
import { pendingInvite } from "@/invite/pending";
import { nameOf } from "@/records/names";
import { Rest } from "@/duel/rest";
import { DuelScreen } from "@/duel/screen";
import { plural } from "@choosy/shared/format";
import { ready } from "@/widget/ready";
import { pairText } from "@/widget/shown";

export default function Duel() {
  const { id, pair } = useLocalSearchParams<"/duel/[id]", { pair?: string }>();
  return <DuelOf key={`${id} ${pair}`} id={Number(id)} pair={pair} />;
}

/** `pair`: the duel that the widget showed, "12-31". */
function DuelOf({ id, pair }: { id: number; pair: string | undefined }) {
  const [line] = useState(() => lineOf(rankingLine(id)));
  // Before anything shows, or another duel would be there for an instant.
  useLayoutEffect(() => {
    const seen = pair && ready.of(id).find((ready) => pairText(ready) === pair);
    if (seen) line.first({ ...seen, to: { playlist_id: id } });
  }, [line, id, pair]);
  const { duel, isPaused, outcome, won } = useLine(line);
  const { data: playlist } = usePlaylist(id);
  const { data: rows } = useQuery(tracksQuery(id));
  const [hasWon, setHasWon] = useState(false);
  const [invite] = useState(() => pendingInvite.of(id));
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
      // Someone sent a link to this music: what was promised comes at the first pause.
      invite ? <Redirect href={{ pathname: "/i/[token]", params: { token: invite } }} /> : <Rest playlist={playlist} onKeepGoing={line.keepGoing} />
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
      under={(answer) => playlist && <Under playlist={playlist} answer={answer} />}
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

function Under({ playlist, answer }: { playlist: Playlist; answer: LineAnswer | null }) {
  const { record, next, progress } = recordOf(playlist);
  const climb = answer && climbOf(answer);
  if (climb) return <Climb key={answer.duel.id} {...climb} />;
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
