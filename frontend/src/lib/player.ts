import { useSyncExternalStore } from "react";
import { PreviewPlayer as Player, usePreviewOf, usePreviewStatusOf, type Sound } from "@choosy/shared/player";
import { freshPreview } from "@choosy/shared/previews";
import { previewFromDeezer } from "@/lib/deezer-preview";
import { preferences } from "@/lib/preferences";

/** A touch screen has its own volume buttons: the app adds no limit, and no mute, that nothing on screen could undo. */
const chosenVolume = () => (window.matchMedia("(pointer: coarse)").matches ? 1 : preferences.get().volume);

function soundOf(audio: HTMLAudioElement): Sound {
  audio.volume = chosenVolume();
  preferences.subscribe(() => {
    audio.volume = chosenVolume();
  });
  return {
    play: (url) => {
      if (url) audio.src = url;
      return audio.play();
    },
    pause: () => audio.pause(),
    setFast: (fast) => {
      // A new source goes back to the default rate, so both are set.
      audio.defaultPlaybackRate = audio.playbackRate = fast ? 2 : 1;
    },
    // The browser blocks sound until the first click on the page: not a broken preview.
    isBlocked: (error) => error instanceof DOMException && error.name === "NotAllowedError",
    tell: ({ playing, ended, progress, failed }) => {
      audio.addEventListener("playing", playing);
      audio.addEventListener("ended", ended);
      audio.addEventListener("timeupdate", () => {
        if (audio.duration > 0 && !audio.ended) progress(audio.currentTime / audio.duration);
      });
      audio.addEventListener("error", failed);
    },
  };
}

export class PreviewPlayer extends Player {
  constructor(audio = new Audio(), freshUrl = (trackId: number) => freshPreview(trackId, previewFromDeezer)) {
    super(soundOf(audio), freshUrl);
  }
}

export const player = new PreviewPlayer();

export const usePreview = (trackId: number) => usePreviewOf(player, trackId);
export const usePreviewStatus = (trackId: number) => usePreviewStatusOf(player, trackId);

/** The track being heard, if any. Does not change while its preview advances. */
export function usePlayingTrackId(): number | null {
  return useSyncExternalStore(player.subscribe, player.getPlayingTrackId);
}
