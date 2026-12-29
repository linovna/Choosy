import { useLine, type Answerable, type LineDuel } from "@choosy/shared/duel-line";
import { useEffect } from "react";
import { AccessibilityInfo, AppState } from "react-native";
import { player } from "@/device/player";

/** In ms. As for the duels, a session ends with an hour without any. */
const SESSION = 3600_000;
/** The last duel that silence was wished for: a cover touched to stop it, headphones unplugged, a call. Null: the duels play. */
let quietAt: number | null = null;
const isQuiet = () => quietAt !== null && Date.now() - quietAt < SESSION;

/** What can be heard of a duel, the song drawn to start first. */
function songsOf({ track_a, track_b, starts }: LineDuel) {
  const songs = [track_a.track, track_b.track];
  return (starts ? songs.reverse() : songs).filter((song) => song.preview_url);
}

/** Opened from a notification, the app may not be in front yet. */
function onceInFront(then: () => void) {
  if (AppState.currentState === "active") {
    then();
    return () => undefined;
  }
  const waiting = AppState.addEventListener("change", (state) => {
    if (state !== "active") return;
    waiting.remove();
    then();
  });
  return () => waiting.remove();
}

/**
 * The duels are played in music: one of the two songs starts with each card, then the other one when it ends, back and forth.
 * `isOn`: the duels are what is on screen.
 */
export function useMusic(line: Answerable, isOn: boolean) {
  const { duel, behind, outcome, isPaused } = useLine(line);

  useEffect(() => {
    if (!isOn) return;
    const ends = [
      player.subscribe(() => {
        const { status } = player.getState();
        if (status === "playing") quietAt = null;
        else if (status === "paused") quietAt = Date.now();
      }),
      player.onEnded((trackId) => {
        // It stopped, but nobody asked for silence.
        quietAt = null;
        const { duel, outcome } = line.get();
        if (!duel || outcome) return;
        const songs = songsOf(duel);
        const next = songs.find((song) => song.track_id !== trackId) ?? songs[0];
        if (next) void player.play(next.track_id, next.preview_url);
      }),
    ];
    return () => {
      ends.forEach((end) => end());
      player.stop();
    };
  }, [isOn, line]);

  const starting = isOn && !isPaused && !outcome && duel?.isAudible ? duel.id : undefined;
  useEffect(() => {
    if (starting === undefined) return;
    let isGone = false;
    const start = async () => {
      if (isQuiet()) {
        quietAt = Date.now();
        return;
      }
      // It would speak over the titles that are read.
      if (await AccessibilityInfo.isScreenReaderEnabled()) return;
      const { duel } = line.get();
      if (isGone || duel?.id !== starting) return;
      const songs = songsOf(duel);
      // The one that starts, then the one that a finger will want to compare it with.
      songs.forEach((song) => player.prepare(song.preview_url!));
      // A finger was faster.
      const { trackId, status } = player.getState();
      if ((status === "playing" || status === "loading") && songs.some((song) => song.track_id === trackId)) return;
      for (const { track_id, preview_url } of songs) {
        await player.play(track_id, preview_url);
        const { trackId, status } = player.getState();
        if (isGone || trackId !== track_id || status !== "error") return;
      }
    };
    const end = onceInFront(() => void start());
    return () => {
      isGone = true;
      end();
    };
  }, [starting, line]);

  // The next one is loaded meanwhile, to start with its card.
  const ahead = isOn && behind?.isAudible && !behind.isPause ? songsOf(behind)[0]?.preview_url : undefined;
  useEffect(() => {
    if (ahead && !isQuiet()) player.prepare(ahead);
  }, [ahead]);
}
