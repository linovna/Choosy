import { PreviewPlayer, usePreviewOf, usePreviewStatusOf, type Sound } from "@choosy/shared/player";
import { freshPreview, isOver } from "@choosy/shared/previews";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioStatus } from "expo-audio";
import { useEffect, useSyncExternalStore } from "react";
import { AppState, Platform } from "react-native";
import { previewFromDeezer } from "@/device/deezer-preview";
import { measure } from "@/device/loudness";
import { fileOf, hold, loadAhead, loadLast } from "@/device/songs-ahead";

/** Without a sound after this long, in ms, the link is as good as broken. A slow network may need 10 s: asked again, the song would start over. */
const TIMEOUT = 20_000;
/** A song never starts nor stops dead, in ms. */
const FADE_IN = 220;
const FADE_OUT = 150;

const ignored = () => undefined;

function phoneSound() {
  let audio: AudioPlayer | undefined;
  let events: Parameters<Sound["tell"]>[0] | undefined;
  let rate = 1;
  let isHeard = false;
  let isAtEnd = false;
  /** It comes as it is played, instead of being on the phone. */
  let isComing = false;
  /** Whether a finger asked for it, on this screen: it is then heard even when the phone is set to silent. */
  let isAsked = false;
  let isLoud: boolean | undefined;
  /** False once it was asked to stop. By itself, the system brings back what it paused. */
  let isWanted = false;
  /** Bumped by each start or stop: a start that had to wait may have been abandoned. */
  let turn = 0;
  /** Whoever waits for the sound to be heard. */
  let waiting: { done: () => void; fail: (error: Error) => void } | undefined;
  /** Whether something on screen follows the sound. */
  let isMeasured = false;
  let ramp: ReturnType<typeof setInterval> | undefined;
  /** The last song is going silent: the next one waits for it. */
  let quieting: Promise<void> | undefined;

  /** Instead of what was playing in another app. This alone cuts nothing. */
  const setLoud = async (loud: boolean) => {
    if (loud === isLoud) return;
    isLoud = loud;
    await setAudioModeAsync({ playsInSilentMode: loud, interruptionMode: "doNotMix", shouldPlayInBackground: false }).catch(ignored);
  };
  void setLoud(true);

  const fade = (what: AudioPlayer, to: number, ms: number) =>
    new Promise<void>((resolve) => {
      clearInterval(ramp);
      const [from, start] = [what.volume, Date.now()];
      ramp = setInterval(() => {
        const share = Math.min(1, (Date.now() - start) / ms);
        what.volume = from + (to - from) * share;
        if (share < 1) return;
        clearInterval(ramp);
        resolve();
      }, 16);
    });
  /** Once the song heard has gone silent. */
  const afterFade = (then: () => void) => {
    const end = quieting!.then(then);
    quieting = end;
    void end.then(() => {
      if (quieting === end) quieting = undefined;
    });
  };

  const listen = ({ error, playing, isBuffering, didJustFinish, currentTime, duration }: AudioStatus) => {
    if (error) {
      isHeard = false;
      hold(false);
      if (waiting) waiting.fail(new Error(error));
      else events?.failed();
      return;
    }
    if (!isWanted) {
      if (playing && !quieting) audio?.pause();
      return;
    }
    if (didJustFinish) {
      isHeard = false;
      isAtEnd = true;
      events?.ended();
      return;
    }
    // Once it is heard, the next ones may be loaded, as long as it does not run out.
    if (isComing && (playing || isHeard)) hold(!playing && isBuffering);
    if (playing && !isHeard) {
      isHeard = true;
      if (audio && audio.volume < 1) void fade(audio, 1, FADE_IN);
      waiting?.done();
      events?.playing();
    } else if (!playing && !isBuffering && isHeard) {
      isHeard = false;
      events?.paused?.();
    }
    if (isHeard && duration > 0) events?.progress(Math.min(1, currentTime / duration));
  };
  // What was already silent when one leaves the app, since headphones were unplugged for instance, stays so when one comes back.
  AppState.addEventListener("change", (state) => {
    if (state !== "active" && !isHeard && !waiting) isWanted = false;
  });

  /** From the first song listened to until one leaves, so that the music that was playing does not come back between two songs. */
  const made = () => {
    if (!audio) {
      audio = createAudioPlayer(null, { updateInterval: 200, keepAudioSessionActive: true });
      audio.addListener("playbackStatusUpdate", listen);
      audio.addListener("audioSampleUpdate", measure);
      if (isMeasured) audio.setAudioSamplingEnabled(true);
    }
    return audio;
  };
  const pause = () => {
    turn++;
    isWanted = false;
    hold(false);
    waiting?.done();
    if (audio && isHeard) {
      const last = audio;
      quieting = fade(last, 0, FADE_OUT);
      afterFade(() => last.pause());
    } else if (!quieting) audio?.pause();
    isHeard = false;
  };

  return {
    play: async (url?: string) => {
      waiting?.done();
      isHeard = false;
      isWanted = false;
      const mine = ++turn;
      if (url) isComing = !url.startsWith("file:");
      hold(!!url && isComing);
      if (quieting) await quieting;
      if (isLoud !== isAsked) await setLoud(isAsked);
      if (mine !== turn) return;
      const audio = made();
      if (url) audio.replace({ uri: url });
      else if (isAtEnd) void audio.seekTo(0);
      isAtEnd = false;
      isWanted = true;
      clearInterval(ramp);
      audio.volume = 0;
      audio.setPlaybackRate(rate, "high");
      return new Promise<void>((resolve, reject) => {
        const end = (then: () => void) => {
          clearTimeout(timer);
          waiting = undefined;
          then();
        };
        const timer = setTimeout(() => waiting?.fail(new Error("Nothing was heard.")), TIMEOUT); // not shown
        waiting = { done: () => end(resolve), fail: (error) => end(() => reject(error)) };
        audio.play();
      });
    },
    pause,
    setFast: (fast: boolean) => {
      if (rate === (fast ? 2 : 1)) return;
      rate = fast ? 2 : 1;
      audio?.setPlaybackRate(rate, "high");
    },
    tell: (told: Parameters<Sound["tell"]>[0]) => void (events = told),
    // Android asks for the microphone before it says what it plays itself: not for that.
    measure: (isOn: boolean) => {
      isMeasured = isOn && Platform.OS === "ios";
      if (audio?.isAudioSamplingSupported) audio.setAudioSamplingEnabled(isMeasured);
    },
    asked: () => void (isAsked = true),
    forget: () => void (isAsked = false),
    release: () => {
      pause();
      isAsked = false;
      const last = audio;
      audio = undefined;
      if (!last) return;
      if (quieting) afterFade(() => last.remove());
      else last.remove();
    },
  } satisfies Sound & Record<string, unknown>;
}

const sound = phoneSound();

class PhonePlayer extends PreviewPlayer {
  /** Under a finger. What only `play`s started by itself. */
  override toggle(trackId: number, url?: string | null) {
    sound.asked();
    super.toggle(trackId, url);
  }
  /** From the phone if it is there. A link known to be dead is not tried. */
  override play(trackId: number, url?: string | null) {
    return super.play(trackId, fileOf(trackId) ?? (url && isOver(url) ? null : url));
  }
  /** So that they start at once, once they are played. */
  prepare = loadAhead;
  /** Once nothing else is left to load. */
  prepareLast = loadLast;
}
export const player = new PhonePlayer(sound, (trackId) => freshPreview(trackId, previewFromDeezer));

/** The screens open that play something, the last one on top. */
const screens: object[] = [];

/** For a screen that plays something: once it is left, the sound of the phone goes back to what was playing before. Unless another screen has it. */
export function useSound(isHere = true) {
  useEffect(() => {
    if (!isHere) return;
    const me = {};
    screens.push(me);
    sound.forget();
    return () => {
      const isLast = screens.at(-1) === me;
      screens.splice(screens.indexOf(me), 1);
      if (!isLast) return;
      player.stop();
      sound.release();
    };
  }, [isHere]);
}

/** While something on screen follows the sound itself: see `loudness.ts`. */
export function useMeasured(isOn: boolean) {
  useEffect(() => {
    if (!isOn) return;
    sound.measure(true);
    return () => sound.measure(false);
  }, [isOn]);
}

export const usePreview = (trackId: number) => usePreviewOf(player, trackId);
/** The song heard, or none. */
export const usePlayingTrackId = () => useSyncExternalStore(player.subscribe, player.getPlayingTrackId);
export const usePreviewStatus = (trackId: number) => usePreviewStatusOf(player, trackId);
