import type { MixKind } from "@choosy/shared/api";
import { mixLine, useLine, type DuelLine } from "@choosy/shared/duel-line";
import { MIX_DUELS, MIX_KINDS, MIXES, type MixAnswer } from "@choosy/shared/mix";
import { playlistQuery, usePlaylist } from "@choosy/shared/queries";
import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState, useSyncExternalStore } from "react";
import { StyleSheet, View } from "react-native";
import { Icon } from "@/design/icon";
import { Menu } from "@/design/menu";
import { Words } from "@/design/words";
import { EyesWon, useEyesWon } from "@/duel/eyes-won";
import { Climb, climbOf, Goal } from "@/duel/goal";
import { lineOf } from "@/duel/lines";
import { MixOver } from "@/duel/mix-over";
import { RecordWon } from "@/duel/record-won";
import { DuelScreen, RankingName, UPPER } from "@/duel/screen";

/** The mixes there is enough music for, as the last one that came says. */
let open: MixKind[] = ["classic"];
const listeners = new Set<() => void>();
const kinds = {
  get: () => open,
  tell: (next: MixKind[]) => {
    open = next;
    listeners.forEach((listener) => listener());
  },
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

/** What counts in the recap: a skipped duel changes nothing, and one that the server does not have yet is not known. */
const playedIn = (line: DuelLine): MixAnswer[] =>
  line.get().answers.flatMap(({ duel, change, before, after }) => (change && before && after && change.result !== "S" ? [{ duel, change, before, after }] : []));

export default function Mix() {
  const { kind: asked } = useLocalSearchParams<{ kind?: MixKind }>();
  const client = useQueryClient();
  const known = useSyncExternalStore(kinds.subscribe, kinds.get);
  const [kind, setKind] = useState<MixKind>(asked && asked in MIXES ? asked : "classic");
  const line = lineOf(mixLine(kind, kinds.tell));
  const { duel, behind, outcome, won, answers } = useLine(line);
  const [hasWon, setHasWon] = useState(false);
  const eyes = useEyesWon(hasWon && !won);

  const placeOf = (of: typeof duel) => (of && of.to !== "final" ? of.to.playlist_id : undefined);
  const { data: playlist } = usePlaylist(placeOf(duel) ?? 0);
  // Known before its duel comes: its title, and its figures before the answer.
  const nextId = placeOf(behind);
  useEffect(() => {
    if (nextId !== undefined) void client.prefetchQuery(playlistQuery(nextId));
  }, [client, nextId]);

  const count = answers.filter(({ verdict }) => verdict !== "S").length;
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
    ) : count >= MIX_DUELS && !outcome ? (
      <MixOver answers={playedIn(line)} onAnother={line.restart} />
    ) : null;

  return (
    <DuelScreen
      key={kind}
      line={line}
      title={
        <View style={styles.menu}>
          <Menu
            label={`Change mix: ${MIXES[kind].name}`}
            choices={MIX_KINDS.map((name) => ({
              title: MIXES[name].name,
              detail: name === kind || known.includes(name) ? MIXES[name].about : "Not enough music for it now",
              symbol: name === kind ? "checkmark" : undefined,
              isOff: name !== kind && !known.includes(name),
              onPress: () => setKind(name),
            }))}
          >
            <View style={styles.title}>
              <Words kind="strong" numberOfLines={1}>
                {MIXES[kind].name}
              </Words>
              <Icon name="down" size={16} width={2.4} />
            </View>
          </Menu>
        </View>
      }
      about={playlist && <RankingName playlist={playlist} isUnder />}
      under={(answer) => {
        const climb = answer && climbOf(answer);
        return climb ? <Climb key={answer.duel.id} {...climb} /> : <Goal words={`${count} of ${MIX_DUELS}`} done={Math.min(1, count / MIX_DUELS)} />;
      }}
      hasArtists={playlist?.kind !== "album"}
      cover={playlist?.picture_med}
      over={over}
    />
  );
}

const { marginTop, ...room } = UPPER;
const styles = StyleSheet.create({ menu: { marginTop }, title: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, ...room } });
