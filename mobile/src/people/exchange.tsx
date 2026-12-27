import type { Person } from "@choosy/shared/api";
import { albumToAsk, exchangeTitle, musicToTry } from "@choosy/shared/friends";
import { playlistsQuery, useAsks } from "@choosy/shared/queries";
import { recordOf } from "@choosy/shared/ranking";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { LittleButton } from "@/design/button";
import { Cover } from "@/design/cover";
import { Part } from "@/design/part";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { AskToRank } from "@/invite/ask-friend";
import { useAdd } from "@/music/bring";
import type { Theirs } from "@/people/their-music";

interface ExchangeProps {
  person: Person;
  /** All they show me. */
  music: Theirs[];
  /** How alike we are, 0 to 1. Null: nothing compares us yet. */
  score: number | null;
  /** Only a friend can be asked for something. */
  isFriend: boolean;
}

/** One music each: what they rank the most and I do not, and what I ranked best and they do not. */
export function Exchange({ person, music, score, isFriend }: ExchangeProps) {
  const router = useRouter();
  const { data: mine } = useQuery(playlistsQuery);
  const asks = useAsks();
  const duels = (id: number) => router.push({ pathname: "/duel/[id]", params: { id } });
  const add = useAdd(({ playlist_id }) => duels(playlist_id));
  if (!mine) return null;
  const forMe = musicToTry(music, mine);
  const forThem = isFriend && asks ? albumToAsk(person, music, mine, asks.sent) : undefined;
  if (!forMe && !forThem) return null;
  const start = ({ kind, deezer_id, title }: Theirs) => {
    const own = mine.find((p) => p.kind === kind && p.deezer_id === deezer_id && p.role === "owner");
    if (own) duels(own.playlist_id);
    else add.mutate({ kind, id: deezer_id, title });
  };
  return (
    <Part title={exchangeTitle(score)}>
      <View style={styles.card}>
        {forMe && (
          <Music picture={forMe.picture_med} title={forMe.title} whom="For you" why={saidOf(forMe, `${person.username} has`, `${person.username} ranked it`)} onPress={() => router.push({ pathname: "/ranking/[id]", params: { id: forMe.playlist_id } })}>
            <LittleButton title="Rank it" label={`Rank ${forMe.title} too`} isBusy={add.isPending} onPress={() => start(forMe)} />
          </Music>
        )}
        {forThem && (
          <Music picture={forThem.picture_med} title={forThem.title} whom={`For ${person.username}`} why={saidOf(forThem, "You have", "You ranked it")} onPress={() => router.push({ pathname: "/ranking/[id]", params: { id: forThem.playlist_id } })}>
            <AskToRank friend={person} id={forThem.playlist_id} title={forThem.title} />
          </Music>
        )}
      </View>
    </Part>
  );
}

function saidOf(ranking: Parameters<typeof recordOf>[0], has: string, ranked: string) {
  const { record } = recordOf(ranking);
  return record ? `${has} a ${record} record on it` : ranked;
}

/** The whole line opens the ranking, where its songs can be heard; the button does what it says. */
function Music({ picture, title, whom, why, onPress, children }: { picture: string | null; title: string; whom: string; why: string; onPress: () => void; children: ReactNode }) {
  return (
    <View style={styles.line}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${whom}, ${title}. ${why}`} onPress={onPress} style={({ pressed }) => [styles.music, pressed && styles.pressed]}>
        <Cover url={picture} size={68} corner={6} />
        <View style={styles.words}>
          <Words kind="small" style={styles.whom}>{whom}</Words>
          <Words kind="strong" numberOfLines={1}>{title}</Words>
          <Words kind="small" quiet numberOfLines={2}>{why}</Words>
        </View>
      </Pressable>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 18, marginHorizontal: 16, padding: 16, borderRadius: 26, backgroundColor: colors.card },
  line: { flexDirection: "row", alignItems: "center", gap: 12 },
  music: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 14 },
  words: { flex: 1, minWidth: 0 },
  whom: { fontWeight: "600", color: colors.lilac },
  pressed: { opacity: 0.6 },
});
