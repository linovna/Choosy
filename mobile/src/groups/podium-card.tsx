import type { GroupPodium, GroupProposed, GroupRanked, Person } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { LittleButton } from "@/design/button";
import { Cover } from "@/design/cover";
import { Faces } from "@/design/face";
import { Icon } from "@/design/icon";
import { Tile } from "@/design/part";
import { useRoom } from "@/design/room";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useRankIt } from "@/music/rank-it";

const WIDTH = 292;
const PLACES = [1, 2, 3];
/** Who made a ranking: the first faces, and how many more. */
const FACES = 3;

export function Voices({ people, nb, around }: { people: Person[]; nb: number; around?: string }) {
  const shown = people.slice(0, FACES);
  return (
    <View style={styles.voices} accessible accessibilityLabel={plural(nb, "member")}>
      <Faces people={shown} size={26} around={around} />
      {nb > shown.length && shown.length > 0 && <Words kind="small" quiet>+{nb - shown.length}</Words>}
    </View>
  );
}

interface CardProps<Music> {
  /** Of the group. */
  code: string;
  music: Music;
  /** Nothing comes after it: it takes the whole width. */
  isAlone: boolean;
}

function useCard({ code, music: { kind, deezer_id: id }, isAlone }: CardProps<GroupRanked | GroupProposed>) {
  const router = useRouter();
  const room = useRoom();
  return {
    open: () => router.push({ pathname: "/group/[code]/[kind]/[id]", params: { code, kind, id } }),
    style: [styles.tile, { width: isAlone ? room - 2 * SIDE : WIDTH }],
  };
}

/** A ranking of the group: its first three songs, and who made it. */
export function PodiumCard({ podium, ...card }: CardProps<GroupRanked> & { podium: GroupPodium | undefined }) {
  const { open, style } = useCard(card);
  const { title, artist, picture_med, nb_people } = card.music;
  const said = podium?.tracks.map((track, i) => `${i + 1}. ${track.title}`) ?? [];
  return (
    <Tile url={picture_med} accessibilityLabel={[title, ...said, plural(nb_people, "member")].join(", ")} onPress={open} style={style}>
      <Head url={picture_med} title={title} detail={artist ?? t("Playlist")} />
      {PLACES.map((place) => (
        <View key={place} style={styles.place}>
          <Words style={[styles.number, place === 1 && styles.first]}>{place}</Words>
          <Words numberOfLines={1} style={[styles.grows, place === 1 && styles.first]}>
            {podium?.tracks[place - 1]?.title}
          </Words>
        </View>
      ))}
      <View style={styles.end}>{podium && <Voices people={podium.people} nb={nb_people} around="#201c26" />}</View>
    </Tile>
  );
}

/** What was proposed: low, so that the rankings stay in sight. */
export function ToRankCard({ line, ...card }: CardProps<GroupProposed> & { line: string }) {
  const { open, style } = useCard(card);
  const { title, picture_med, is_ranked } = card.music;
  const { rank, isBusy } = useRankIt(card.music);
  return (
    <Tile url={picture_med} style={[style, styles.toRank]}>
      <Pressable accessible={false} onPress={open} style={({ pressed }) => pressed && styles.pressed}>
        <Cover url={picture_med} size={88} corner={6} />
      </Pressable>
      <View style={styles.grows}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${line}`} onPress={open} style={({ pressed }) => pressed && styles.pressed}>
          <Words kind="strong" numberOfLines={1}>{title}</Words>
          <Words kind="small" numberOfLines={1} style={styles.detail}>{line}</Words>
        </Pressable>
        {!is_ranked && <LittleButton title={t("Rank")} label={t("Rank {title}", { title })} isBusy={isBusy} onPress={rank} style={styles.rank} />}
      </View>
    </Tile>
  );
}

/** When nothing is proposed: the way to begin. */
export function ProposeCard({ onPress }: { onPress: () => void }) {
  return (
    <Tile url={null} onPress={onPress} style={styles.propose}>
      <Icon name="plus" size={24} />
      <View style={styles.grows}>
        <Words kind="strong">{t("Propose an album")}</Words>
        <Words kind="small" quiet>{t("Everyone ranks it, then your podium shows.")}</Words>
      </View>
    </Tile>
  );
}

function Head({ url, title, detail }: { url: string | null; title: string; detail: string }) {
  return (
    <View style={styles.head}>
      <Cover url={url} size={66} corner={6} />
      <View style={styles.grows}>
        <Words kind="strong" numberOfLines={1} style={styles.title}>{title}</Words>
        <Words kind="small" numberOfLines={1} style={styles.detail}>{detail}</Words>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { marginHorizontal: 0, padding: 16 },
  pressed: { opacity: 0.6 },
  head: { flexDirection: "row", alignItems: "center", gap: 13, paddingBottom: 14 },
  grows: { flex: 1, minWidth: 0 },
  title: { fontSize: 18 },
  detail: { opacity: 0.75 },
  place: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 28 },
  number: { width: 14, opacity: 0.6, fontWeight: "600" },
  first: { fontWeight: "700", opacity: 1 },
  end: { flexDirection: "row", alignItems: "center", minHeight: 30, marginTop: 12 },
  toRank: { flexDirection: "row", alignItems: "center", gap: 13, padding: 14 },
  rank: { alignSelf: "flex-start", minHeight: 36, marginTop: 8 },
  propose: { flexDirection: "row", alignItems: "center", gap: 16, paddingVertical: 18, paddingHorizontal: 20, backgroundColor: colors.card },
  voices: { flexDirection: "row", alignItems: "center", gap: 6 },
});
