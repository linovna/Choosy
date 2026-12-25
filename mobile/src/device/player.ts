import { PreviewPlayer, usePreviewOf, usePreviewStatusOf, type Sound } from "@choosy/shared/player";
import { freshPreview } from "@choosy/shared/previews";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import { previewFromDeezer } from "@/device/deezer-preview";

/** Without an answer after this long, in ms, the link is as good as broken. */
const TIMEOUT = 8000;

function phoneSound(): Sound {
  // Heard even when the phone is set to silent, as in any music app, and instead of what was playing.
  void setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "doNotMix", shouldPlayInBackground: false });
  const audio = createAudioPlayer(null, { updateInterval: 200 });
  let events: Parameters<Sound["tell"]>[0] | undefined;
  let rate = 1;
  let isHeard = false;
  let isOver = false;
  /** Whoever waits for the sound to be heard. */
  let waiting: { done: () => void; fail: (error: Error) => void } | undefined;

  audio.addListener("playbackStatusUpdate", ({ error, playing, didJustFinish, currentTime, duration }) => {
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
    }
    if (isHeard && duration > 0) events?.progress(Math.min(1, currentTime / duration));
  });

  return {
    play: (url) => {
      waiting?.done();
      isHeard = false;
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
      audio.pause();
    },
    setFast: (fast) => {
      rate = fast ? 2 : 1;
      audio.setPlaybackRate(rate, "high");
    },
    tell: (told) => (events = told),
  };
}

export const player = new PreviewPlayer(phoneSound(), (trackId) => freshPreview(trackId, previewFromDeezer));

export const usePreview = (trackId: number) => usePreviewOf(player, trackId);
export const usePreviewStatus = (trackId: number) => usePreviewStatusOf(player, trackId);
