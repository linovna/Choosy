import type { Final as FinalOf } from "@choosy/shared/api";
import { finalLine, useLine } from "@choosy/shared/duel-line";
import { describe, FAVOURITES, isWaiting, playersOf, titleOf, toOpen } from "@choosy/shared/final";
import { percent } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { finalQuery, useMe } from "@choosy/shared/queries";
import { favouritesStory } from "@choosy/shared/story";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, AccessibilityInfo, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useRoom } from "@/design/room";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Missing } from "@/design/missing";
import { colors, SIDE, soft } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { useSound } from "@/device/player";
import { Goal } from "@/duel/goal";
import { lineOf } from "@/duel/lines";
import { DuelScreen } from "@/duel/screen";
import { Stage } from "@/duel/stage";
import { Eyes, type EyesHandle } from "@/mascot/eyes";
import { Five } from "@/me/favourites";
import { SITE } from "@/device/site";
import { goBack, goHome } from "@/pages/go-home";
import { useShowStory } from "@/story/show";

/** The songs that stand out most in all my rankings meet here, and the first five are my favourites. */
export default function Final() {
  const router = useRouter();
  const asked = useQuery(finalQuery);
  const final = asked.data;
  const [hasStarted, setStarted] = useState(false);
  if (!final) {
    return (
      <Stage actions={<Button title={t("Back")} kind="plain" onPress={() => goBack(router)} />}>
        <Missing of={[asked]} />
      </Stage>
    );
  }
  if (final.rankings_needed > 0) {
    return (
      <Stage actions={<Button title={t("Back")} onPress={() => goBack(router)} />}>
        <Words kind="title" style={styles.center}>
          {t("Your final is not open yet")}
        </Words>
        <Words quiet style={styles.center}>
          {t("Rank {albums}: the songs that <how>stand out most</how> will meet here.", { albums: toOpen(final), how: (words) => words })}
        </Words>
      </Stage>
    );
  }
  // One that was left halfway goes on at once.
  const isNew = isWaiting(final) && (final.progress === 0 || final.is_decided);
  return isNew && !hasStarted ? <Opening final={final} onStart={() => setStarted(true)} /> : <Duels final={final} />;
}

const GAP = 12;

/** Who plays, before the first duel. */
function Opening({ final, onStart }: { final: FinalOf; onStart: () => void }) {
  const router = useRouter();
  const width = useRoom();
  const players = playersOf(final);
  const across = players.length <= 4 ? 2 : 4;
  const size = Math.min(150, Math.floor((width - 2 * SIDE - (across - 1) * GAP) / across));
  return (
    <Stage
      cover={players[0]?.track.cover_url}
      actions={
        <>
          <Button title={t("Start")} kind="white" isDuel onPress={onStart} />
          <Button title={t("Later")} kind="plain" onPress={() => goBack(router)} />
        </>
      }
    >
      <Words kind="title" style={styles.title}>
        {titleOf(final)}
      </Words>
      <Words style={[styles.center, styles.what]}>{describe(final)}</Words>
      <View style={styles.players}>
        {players.map(({ track, playlist_title }) => (
          <View key={track.track_id} accessible accessibilityLabel={t("{title}, from {playlist}", { title: track.title, playlist: playlist_title })} style={{ width: size }}>
            <Cover url={track.cover_url} size={size} corner={5} />
            <Words numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.name}>
              {track.title}
            </Words>
          </View>
        ))}
      </View>
    </Stage>
  );
}

function Duels({ final }: { final: FinalOf }) {
  const client = useQueryClient();
  const [line] = useState(() => lineOf(finalLine()));
  const { duel, isPaused, outcome } = useLine(line);
  // Whoever goes on after the result is not stopped again.
  const [goesOn, setGoesOn] = useState(false);
  const isOver = isPaused && !outcome;
  useEffect(() => {
    if (!isOver) return;
    if (goesOn) line.keepGoing();
    // The last answers may have changed the order.
    else void client.invalidateQueries({ queryKey: finalQuery.queryKey, exact: true });
  }, [isOver, goesOn, line, client]);
  return (
    <DuelScreen
      line={line}
      title={
        <Words kind="strong" accessibilityRole="header">
          {t("The final")}
        </Words>
      }
      about={final.is_over ? t("Between your favourites") : null}
      under={<Goal words={final.progress < 1 ? t("{share} of the final", { share: percent(final.progress) }) : t("Your five are chosen")} done={final.progress} />}
      hasArtists
      cover={duel?.track_a.track.cover_url ?? final.finalists[0]?.track.cover_url}
      over={isOver && !goesOn ? <Result final={final} onKeepGoing={() => setGoesOn(true)} /> : null}
    />
  );
}

/** The five winners, the first one large. */
function Result({ final, onKeepGoing }: { final: FinalOf; onKeepGoing: () => void }) {
  const router = useRouter();
  const { data: me } = useMe();
  const eyes = useRef<EyesHandle>(null);
  const show = useShowStory();
  const toMyPage = () => goHome(router, "Me"); // not shown
  // The last answer may still be on its way: until then, the order is not the final one.
  const songs = final.is_over ? final.finalists.slice(0, FAVOURITES).map(({ track }) => track) : [];
  const first = songs[0];
  const isReady = first !== undefined;
  useEffect(() => {
    if (!isReady) return;
    feel.win();
    AccessibilityInfo.announceForAccessibility(t("Your five favourites"));
    const timer = setTimeout(() => eyes.current?.play("delight"), 500);
    return () => clearTimeout(timer);
  }, [isReady]);
  useSound();
  return (
    <Stage
      cover={first?.cover_url}
      button={isReady ? { icon: "send", label: t("Make a story"), onPress: () => show([favouritesStory({ tracks: songs })], SITE) } : undefined}
      actions={
        <>
          <Button title={t("See my page")} onPress={toMyPage} />
          <Button title={t("Keep going")} kind="plain" onPress={onKeepGoing} />
        </>
      }
    >
      <Eyes ref={eyes} height={64} skin={me?.eyes_skin} style={styles.eyes} />
      <Words kind="title" style={styles.center}>
        {t("Your five favourites")}
      </Words>
      {isReady ? (
        <Animated.View entering={FadeInDown.delay(150).duration(520).easing(soft)} style={styles.five}>
          <Five songs={songs} isMine={false} />
        </Animated.View>
      ) : (
        <ActivityIndicator color={colors.text} style={styles.wait} />
      )}
    </Stage>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: "center" },
  title: { fontSize: 44, lineHeight: 48, textAlign: "center" },
  what: { maxWidth: 320 },
  players: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: GAP, paddingTop: 22 },
  name: { paddingTop: 5, fontSize: 12.5, lineHeight: 16, fontWeight: "600" },
  eyes: { marginBottom: 6 },
  // Its own sides are those of a page.
  five: { alignSelf: "stretch", marginHorizontal: -SIDE, paddingTop: 20 },
  wait: { height: 240 },
});
