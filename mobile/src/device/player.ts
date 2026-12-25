import { PreviewPlayer, usePreviewOf, usePreviewStatusOf, type Sound } from "@choosy/shared/player";
import { freshPreview } from "@choosy/shared/previews";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioStatus } from "expo-audio";
import { useSyncExternalStore } from "react";
import { previewFromDeezer } from "@/device/deezer-preview";

/** Without an answer after this long, in ms, the link is as good as broken. */
const TIMEOUT = 8000;

function phoneSound(): Sound & { release: () => void } {
  // Heard even when the phone is set to silent, as in any music app, and instead of what was playing. This alone cuts nothing.
  void setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "doNotMix", shouldPlayInBackground: false });
  let audio: AudioPlayer | undefined;
  let events: Parameters<Sound["tell"]>[0] | undefined;
  let rate = 1;
  let isHeard = false;
  let isOver = false;
  /** Whoever waits for the sound to be heard. */
  let waiting: { done: () => void; fail: (error: Error) => void } | undefined;

  const listen = ({ error, playing, isBuffering, didJustFinish, currentTime, duration }: AudioStatus) => {
    if (error) {
      isHeard = false;
      if (waiting) waiting.fail(new Error(error));
      else events?.failed();
      return;
    }
    if (didJustFinish) {
      isHeard = false;
      isOver = true;
      events?.ended();
      return;
    }
    if (playing && !isHeard) {
      isHeard = true;
      waiting?.done();
      events?.playing();
    } else if (!playing && !isBuffering && isHeard) {
      isHeard = false;
      events?.paused?.();
    }
    if (isHeard && duration > 0) events?.progress(Math.min(1, currentTime / duration));
  };
  /** From the first song listened to until one leaves, so that the music that was playing does not come back between two songs. */
  const made = () => {
    if (!audio) {
      audio = createAudioPlayer(null, { updateInterval: 200, keepAudioSessionActive: true });
      audio.addListener("playbackStatusUpdate", listen);
    }
    return audio;
  };

  return {
    play: (url) => {
      waiting?.done();
      isHeard = false;
      const audio = made();
      if (url) audio.replace({ uri: url });
      else if (isOver) void audio.seekTo(0);
      isOver = false;
      audio.setPlaybackRate(rate, "high");
      return new Promise((resolve, reject) => {
        const end = (then: () => void) => {
          clearTimeout(timer);
          waiting = undefined;
          then();
        };
        const timer = setTimeout(() => waiting?.fail(new Error("Nothing was heard.")), TIMEOUT);
        waiting = { done: () => end(resolve), fail: (error) => end(() => reject(error)) };
        audio.play();
      });
    },
    pause: () => {
      isHeard = false;
      waiting?.done();
      audio?.pause();
    },
    setFast: (fast) => {
      rate = fast ? 2 : 1;
      audio?.setPlaybackRate(rate, "high");
    },
    release: () => {
      audio?.remove();
      audio = undefined;
    },
    tell: (told) => (events = told),
  };
}

const sound = phoneSound();
export const player = new PreviewPlayer(sound, (trackId) => freshPreview(trackId, previewFromDeezer));

/** Leaves the sound of the phone to what was playing before. */
export function releaseSound() {
  player.stop();
  sound.release();
}

export const usePreview = (trackId: number) => usePreviewOf(player, trackId);
/** The song heard, or none. */
export const usePlayingTrackId = () => useSyncExternalStore(player.subscribe, player.getPlayingTrackId);
export const usePreviewStatus = (trackId: number) => usePreviewStatusOf(player, trackId);
