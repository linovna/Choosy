import type { Person } from "@choosy/shared/api";
import { albumToAsk, exchangeReason, exchangeTitle, musicToTry } from "@choosy/shared/friends";
import { t } from "@choosy/shared/i18n";
import { playlistsQuery, useAsks } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { LittleButton } from "@/design/button";
import { Cover } from "@/design/cover";
import { Part } from "@/design/part";
import { Cross } from "@/design/round";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { AskToRank } from "@/invite/ask-friend";
import { useAdd } from "@/music/bring";
import { useDismiss } from "@/people/put-away";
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

/** One music each: what they rank the most and I do not, and what I ranked best and they do not. Put away, it leaves its place to the next one. */
export function Exchange({ person, music, score, isFriend }: ExchangeProps) {
  const router = useRouter();
  const { data: mine } = useQuery(playlistsQuery);
  const asks = useAsks();
  const { isAway, isKnown, dismiss } = useDismiss();
  const duels = (id: number) => router.push({ pathname: "/duel/[id]", params: { id } });
  const add = useAdd(({ playlist_id }) => duels(playlist_id));
  if (!mine || !isKnown) return null;
  const forMe = musicToTry(music, mine, isAway);
  const forThem = isFriend && asks ? albumToAsk(person, music, mine, asks.sent, isAway) : undefined;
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
          <Music
            ranking={forMe}
            whom={t("For you")}
            why={exchangeReason(forMe, false)}
            awayLabel={t("Not interested in {title}", { title: forMe.title })}
            onPutAway={() => dismiss(forMe.kind, forMe.deezer_id)}
          >
            <LittleButton title={t("Rank it")} label={t("Rank {title} too", { title: forMe.title })} isBusy={add.isPending} onPress={() => start(forMe)} />
          </Music>
        )}
        {forThem && (
          <Music
            ranking={forThem}
            whom={t("For {name}", { name: person.username })}
            why={exchangeReason(forThem, true)}
            awayLabel={t("Not {title} for {name}", { title: forThem.title, name: person.username })}
            onPutAway={() => dismiss(forThem.kind, forThem.deezer_id, person.user_id)}
          >
            <AskToRank friend={person} id={forThem.playlist_id} title={forThem.title} />
          </Music>
        )}
      </View>
    </Part>
  );
}

interface MusicProps {
  ranking: Pick<Theirs, "playlist_id" | "title" | "picture_med">;
  whom: string;
  why: string;
  awayLabel: string;
  onPutAway: () => void;
  children: ReactNode;
}

/** The whole line opens the ranking, where its songs can be heard; the button does what it says. */
function Music({ ranking: { playlist_id, title, picture_med }, whom, why, awayLabel, onPutAway, children }: MusicProps) {
  const router = useRouter();
  return (
    <View style={styles.line}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${whom}, ${title}. ${why}`}
        onPress={() => router.push({ pathname: "/ranking/[id]", params: { id: playlist_id } })}
        style={({ pressed }) => [styles.music, pressed && styles.pressed]}
      >
        <Cover url={picture_med} size={72} corner={6} />
        <View style={styles.words}>
          <Words kind="small" numberOfLines={1} style={styles.whom}>{whom}</Words>
          <Words kind="strong" numberOfLines={1}>{title}</Words>
          <Words kind="small" quiet numberOfLines={1}>{why}</Words>
        </View>
      </Pressable>
      {/* Above the button, it takes nothing from the words. */}
      <View style={styles.answers}>
        <Cross label={awayLabel} onPress={onPutAway} />
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 18, marginHorizontal: 16, padding: 16, borderRadius: 26, backgroundColor: colors.card },
  line: { flexDirection: "row", alignItems: "center", gap: 10 },
  music: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 12 },
  words: { flex: 1, minWidth: 0 },
  answers: { alignItems: "flex-end", gap: 6 },
  whom: { fontWeight: "600", color: colors.lilac },
  pressed: { opacity: 0.6 },
});
