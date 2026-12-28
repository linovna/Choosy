import type { Playlist, RecordName } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { inviteLinkQuery, tracksQuery, useMe } from "@choosy/shared/queries";
import { nameOf, recordTitle } from "@choosy/shared/record-names";
import { dressOf } from "@choosy/shared/trophies/skins";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeInDown, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { metals, soft } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { Stage } from "@/duel/stage";
import { sendInvite } from "@/invite/link";
import { NewSkins } from "@/records/new-skins";
import { RecordInHand } from "@/records/record-in-hand";
import { drawChallenge } from "@/story/draw";

const SIZE = 290;
/** In ms: the cover shows, then turns over, and its other side is the record. */
const TURNS_AT = 450;
const TURN = 1050;

export function RecordWon({ playlist, record, onKeepGoing }: { playlist: Playlist; record: RecordName; onKeepGoing: () => void }) {
  const router = useRouter();
  const { data: me } = useMe();
  const { playlist_id: id } = playlist;
  const { data: rows } = useQuery(tracksQuery(id));
  // A guest sends no link.
  const { data: link } = useQuery({ ...inviteLinkQuery(id, true), enabled: me?.is_guest === false });
  const cover = playlist.picture_big ?? playlist.picture_med;
  const skin = dressOf(playlist, me?.record_skin);
  const won = { record, skin, ranking: id, title: playlist.title, cover };
  // Drawn while the record turns: the share menu opens at once. Without it, the link is still sent.
  const { data: picture } = useQuery({ queryKey: ["challenge", won], queryFn: () => drawChallenge(won), enabled: me?.is_guest === false, staleTime: Infinity, retry: false });
  const isStill = useReducedMotion();
  const turn = useSharedValue(isStill ? 180 : 0);
  useEffect(() => {
    turn.set(withDelay(TURNS_AT, withTiming(180, { duration: TURN, easing: Easing.bezier(0.5, 0, 0.2, 1.25) })));
    const there = setTimeout(feel.win, isStill ? 0 : TURNS_AT + TURN / 2);
    AccessibilityInfo.announceForAccessibility(t("{record} on {title}", { record: recordTitle(record), title: playlist.title }));
    return () => clearTimeout(there);
  }, [turn, isStill, record, playlist.title]);
  const front = useAnimatedStyle(() => ({ opacity: turn.value < 90 ? 1 : 0, transform: [{ perspective: 900 }, { rotateY: `${turn.value}deg` }] }));
  const back = useAnimatedStyle(() => ({
    opacity: turn.value < 90 ? 0 : 1,
    transform: [{ perspective: 900 }, { rotateY: `${turn.value - 180}deg` }, { scale: interpolate(turn.value, [90, 180], [0.9, 1]) }],
  }));
  const appears = (after: number) => FadeInDown.delay(isStill ? 0 : TURNS_AT + TURN * 0.7 + after).duration(420).easing(soft);
  return (
    <Stage
      cover={cover}
      actions={
        <>
          <Button title={t("See my ranking")} onPress={() => router.replace({ pathname: "/ranking/[id]", params: { id } })} />
          {me?.is_guest === false && <Button title={t("Challenge a friend")} kind="calm" isOff={!link} onPress={() => link && sendInvite(link.token, playlist, record, picture)} />}
          {/* Something worth keeping, for the first time. */}
          {me?.is_guest && <Button title={t("Create an account to keep it")} kind="calm" onPress={() => router.push("/account")} />}
          <Button title={t("Keep going")} kind="plain" onPress={onKeepGoing} />
        </>
      }
    >
      <View style={styles.record}>
        <Animated.View style={back}>
          <RecordInHand record={record} skin={skin} ranking={id} size={SIZE} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, front]} pointerEvents="none">
          <Cover url={cover} size={SIZE} corner={8} />
        </Animated.View>
      </View>
      <Animated.View entering={appears(0)}>
        <Words kind="title" style={[styles.words, styles.metal, { color: metals[record] }]}>
          {nameOf(record)}
        </Words>
      </Animated.View>
      <Animated.View entering={appears(120)}>
        <Words kind="strong" style={styles.words}>
          {playlist.title}
        </Words>
        {rows?.[0] && (
          <Words quiet style={styles.words}>
            {t("Your number one: {title}", { title: rows[0].track.title })}
          </Words>
        )}
      </Animated.View>
      <NewSkins beforeEyes />
    </Stage>
  );
}

const styles = StyleSheet.create({
  record: { width: SIZE, height: SIZE, marginBottom: 26 },
  words: { textAlign: "center" },
  metal: { fontSize: 44, lineHeight: 50 },
});
