import { useLine, type Answerable, type LineDuel } from "@choosy/shared/duel-line";
import { useEffect, useRef } from "react";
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

/**
 * Has the songs to come on the phone. First the one that a finger will want to compare with the one that plays, then the one that
 * starts the next duel, even after a pause. The one that plays comes by itself: it is only kept for when it plays again.
 */
function loadSongs(line: Answerable) {
  const { duel, behind, outcome } = line.get();
  const known = (one: LineDuel | undefined) => (one?.isAudible ? songsOf(one) : []);
  const [first, other] = outcome ? [] : known(duel);
  const next = known(behind);
  player.prepare([other, ...next.slice(0, outcome ? 2 : 1), first].filter((song) => song !== undefined));
}

/** The first of these songs that can be heard, unless something else happens meanwhile. */
async function playFirst(songs: ReturnType<typeof songsOf>, isGone: () => boolean, onTry?: () => void) {
  for (const { track_id, preview_url } of songs) {
    const playing = player.play(track_id, preview_url);
    onTry?.();
    await playing;
    const { trackId, status } = player.getState();
    if (isGone() || trackId !== track_id || status !== "error") return;
  }
}

/** In ms: the page has first what it shows. */
export const AFTER_PAGE = 1500;

/** On a page that only shows a duel, or during a pause before one: its two songs, which a finger may play there, then the one that starts the next duel, are there before one asks for them. */
export function useMusicAhead(line: Answerable, isOn: boolean) {
  const { duel, behind, outcome } = useLine(line);
  const isKnown = isOn && !outcome && !!duel?.isAudible;
  const next = behind?.isAudible ? behind.id : undefined;
  useEffect(() => {
    if (!isKnown) return;
    const timer = setTimeout(() => {
      const { duel, behind } = line.get();
      if (!isQuiet()) player.prepare([...(duel ? songsOf(duel) : []), ...(behind?.isAudible ? songsOf(behind).slice(0, 1) : [])]);
    }, AFTER_PAGE);
    return () => clearTimeout(timer);
  }, [isKnown, duel?.id, next, line]);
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
  /** The duel whose song has started: until then, nothing else is loaded. */
  const started = useRef<number>(undefined);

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
        // The same one again when the other cannot be heard.
        void playFirst([...songs.filter((song) => song.track_id !== trackId), ...songs.filter((song) => song.track_id === trackId)], () => line.get().duel !== duel);
      }),
    ];
    return () => {
      ends.forEach((end) => end());
      player.prepare([]);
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
      started.current = starting;
      // A finger was faster.
      const { trackId, status } = player.getState();
      if ((status === "playing" || status === "loading") && songs.some((song) => song.track_id === trackId)) {
        loadSongs(line);
        return;
      }
      await playFirst(songs, () => isGone, () => loadSongs(line));
    };
    const end = onceInFront(() => void start());
    return () => {
      isGone = true;
      end();
    };
  }, [starting, line]);

  // The next one is loaded meanwhile, to start with its card.
  const next = isOn && behind?.isAudible ? behind.id : undefined;
  const isAnswered = !!outcome;
  useEffect(() => {
    if (next !== undefined && !isQuiet() && (isAnswered || started.current === line.get().duel?.id)) loadSongs(line);
  }, [next, isAnswered, line]);
}
