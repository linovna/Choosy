import type { Track } from "@choosy/shared/api";
import { useIsFocused } from "expo-router";
import { useEffect, useRef } from "react";
import { player } from "@/device/player";

/** So many in a row that cannot be heard: it is the network, or an album that Deezer no longer has. */
const GIVES_UP = 6;

/** On a page of songs, the end of one starts the next one shown, down to the last. One that cannot be heard is passed. Not under another screen, which has its own sound. */
export function useNextSongs(songs: { track: Track }[]) {
  const isHere = useIsFocused();
  const shown = useRef(songs);
  useEffect(() => void (shown.current = songs), [songs]);
  useEffect(() => {
    if (!isHere) return;
    let isGone = false;
    const after = (id: number) => {
      const at = shown.current.findIndex(({ track }) => track.track_id === id);
      return at < 0 ? undefined : shown.current[at + 1]?.track;
    };
    let ahead: number | null = null;
    const ends = [
      // The next one is loaded meanwhile, to start at once.
      player.subscribe(() => {
        const heard = player.getPlayingTrackId();
        if (heard === null || heard === ahead) return;
        ahead = heard;
        const next = after(heard);
        player.prepare(next ? [next] : []);
      }),
      player.onEnded(async (ended) => {
        let next = after(ended);
        for (let tries = 0; next && tries < GIVES_UP; tries++) {
          const id: number = next.track_id;
          await player.play(id, next.preview_url);
          const { trackId, status } = player.getState();
          // Something else was touched meanwhile, or it is heard.
          if (isGone || trackId !== id || status !== "error") return;
          next = after(id);
        }
      }),
    ];
    return () => {
      isGone = true;
      ends.forEach((end) => end());
    };
  }, [isHere]);
}
