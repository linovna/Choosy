import type { Playlist } from "@choosy/shared/api";
import { isNearRecord, rankingLine, useLine } from "@choosy/shared/duel-line";
import { t } from "@choosy/shared/i18n";
import { tracksQuery, usePlaylist } from "@choosy/shared/queries";
import { duelsLeft, recordOf, stakesOf } from "@choosy/shared/ranking";
import { goalOf, nameOf } from "@choosy/shared/record-names";
import { useQuery } from "@tanstack/react-query";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useEffect, useLayoutEffect, useState } from "react";
import { metals } from "@/design/theme";
import { Words } from "@/design/words";
import { EyesWon, useEyesWon } from "@/duel/eyes-won";
import type { FactOf } from "@/duel/fact";
import { Goal } from "@/duel/goal";
import { lineOf } from "@/duel/lines";
import { RecordWon } from "@/duel/record-won";
import { pendingInvite } from "@/invite/pending";
import { Rest } from "@/duel/rest";
import { DuelScreen, RankingName, useIsOverRanking } from "@/duel/screen";
import { nth, plural } from "@choosy/shared/format";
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
  const isOverRanking = useIsOverRanking(id);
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

  /** In an album, everything but the song itself is known: its place, and when. */
  const factOf: FactOf | undefined =
    playlist?.kind === "album"
      ? ({ track_id }, known) => {
          const position = rows?.find(({ track }) => track.track_id === track_id)?.position;
          const year = playlist.release_date?.slice(0, 4) ?? known;
          return [year, position && t("{nth} song of the album", { nth: nth(position) })].filter(Boolean).join(", ") || null;
        }
      : undefined;

  return (
    <DuelScreen
      line={line}
      factOf={factOf}
      title={playlist && <RankingName playlist={playlist} isBack={isOverRanking} />}
      isTitleBack={isOverRanking}
      about={duel && playlist && rows && stakesOf(playlist, rows, duel)}
      under={playlist && <Under playlist={playlist} />}
      hasArtists={playlist?.kind !== "album"}
      cover={playlist?.picture_med}
      over={over}
    />
  );
}

function Under({ playlist }: { playlist: Playlist }) {
  const { record, next, progress } = recordOf(playlist);
  return (
    <Goal
      record={record}
      done={progress}
      words={
        next ? (
          t("{duels} to {record}", { duels: plural(duelsLeft(playlist), "duel"), record: <Words kind="strong" style={{ color: metals[next.name] }}>{goalOf(next.name)}</Words> })
        ) : (
          record && nameOf(record)
        )
      }
    />
  );
}
