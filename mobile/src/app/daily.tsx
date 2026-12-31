import type { Playlist } from "@choosy/shared/api";
import { isReached, sayStreak, sayToday } from "@choosy/shared/daily";
import { doses } from "@choosy/shared/doses";
import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { MIXES, useMixes } from "@choosy/shared/mix";
import { begunOf, duelsToNext, nextUp } from "@choosy/shared/next-up";
import { dailyQuery, playlistsQuery, toRankQuery } from "@choosy/shared/queries";
import { recordOf } from "@choosy/shared/ranking";
import { useWeeklyAlbum } from "@choosy/shared/weekly-album";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { DailyRing } from "@/daily/ring";
import { Week } from "@/daily/week";
import { Cover } from "@/design/cover";
import { Four } from "@/design/four";
import { Group, SwitchLine } from "@/design/group";
import { Missing } from "@/design/missing";
import { Part } from "@/design/part";
import { Row } from "@/design/row";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useNotices } from "@/device/notices";
import { noticeSwitches, useNoticeSwitches } from "@/device/own-notices";
import { useAdd } from "@/music/bring";
import { Over } from "@/pages/over";

const COVER = 52;

/** The goal of the day: where it is, what the days make, and where to play. */
export default function DailyGoal() {
  const asked = useQuery(dailyQuery());
  const daily = asked.data;
  const { permission, ask } = useNotices();
  const switches = useNoticeSwitches();
  if (!daily) return <Over title={t("Today")}><Missing of={[asked]} /></Over>;
  const remind = (day: boolean) => {
    noticeSwitches.set({ day });
    if (day && permission !== "yes") void ask();
  };
  return (
    <Over title={t("Today")}>
      <View style={styles.top}>
        <DailyRing daily={daily} size={124} />
        <View>
          <Words kind="heading" style={styles.center}>
            {sayToday(daily)}
          </Words>
          <Words quiet style={styles.center}>
            {sayStreak(daily)}
          </Words>
          {daily.longest > daily.streak && (
            <Words kind="small" quiet style={styles.center}>
              {tn(daily.longest, "Your longest: {n} day", "Your longest: {n} days")}
            </Words>
          )}
        </View>
        <Week week={daily.week} />
      </View>
      <ToPlay title={isReached(daily) ? t("If you want more") : t("Where to play")} />
      <View style={styles.rule}>
        <Group note={t("{goal} duels a day, in any of your rankings. One day off a week does not end your streak.", { goal: daily.goal })}>
          <SwitchLine title={t("Remind me")} detail={t("Once, when a streak is going on")} isOn={permission === "yes" && switches.day} onChange={remind} />
        </Group>
      </View>
    </Over>
  );
}

/** The short set of the day, from what is on Home: my next duel, my mix, and the album of the week until it is ranked. */
function ToPlay({ title }: { title: string }) {
  const router = useRouter();
  const { data: playlists = [] } = useQuery(playlistsQuery);
  const { data: found } = useQuery(toRankQuery);
  const { album } = useWeeklyAlbum();
  const mix = useMixes().find(({ kind }) => kind === "classic");
  const toDuel = ({ playlist_id }: Pick<Playlist, "playlist_id">) => router.push({ pathname: "/duel/[id]", params: { id: playlist_id } });
  const add = useAdd(toDuel);
  const ofTheWeek = playlists.find((p) => p.kind === "album" && p.deezer_id === album?.deezer_id && p.role === "owner");
  const next = [...begunOf(playlists, doses.isResting), ...nextUp(playlists, found?.to_start ?? [], doses.isResting).untouched].find((p) => p !== ofTheWeek && !doses.isResting(p.playlist_id));
  const isRanked = ofTheWeek !== undefined && recordOf(ofTheWeek).record !== undefined;
  return (
    <Part title={title}>
      {next && <Row before={<Cover url={next.picture_med} size={COVER} corner={6} />} title={next.title} detail={duelsToNext(next)} onPress={() => toDuel(next)} />}
      {mix && <Row before={<Four music={mix.music} size={COVER} />} title={t(MIXES.classic.name)} detail={t(MIXES.classic.about)} onPress={() => router.push({ pathname: "/mix", params: { kind: "classic" } })} />}
      {album && !isRanked && (
        <Row
          before={<Cover url={album.cover_url} size={COVER} corner={6} />}
          title={album.title}
          detail={t("Album of the week")}
          onPress={() => (ofTheWeek ? toDuel(ofTheWeek) : !add.isPending && add.mutate({ kind: "album", id: album.album_id, title: album.title }))}
        />
      )}
    </Part>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: "center", gap: 22, paddingTop: 14, paddingHorizontal: SIDE },
  center: { textAlign: "center" },
  rule: { paddingTop: 30 },
});
