import type { AudioSample } from "expo-audio";
import { makeMutable } from "react-native-reanimated";

/** The bass of what was last heard, in short moments, each from 0 to 1 beside the loudest of the song so far. `ms`: how long all of it lasts. `id` changes with each. */
export const heard = makeMutable<{ id: number; ms: number; moments: number[] }>({ id: 0, ms: 1, moments: [] });

const RATE = 44_100;
/** The phone gives about a tenth of a second at a time: too long for a beat. */
const MOMENTS = 4;
/** How much of each sample gets in, to keep what is under 150 hertz. */
const BASS = 1 - Math.exp((-2 * Math.PI * 150) / RATE);
/** The loudest moment is forgotten slowly: a quiet song moves as much as a loud one. */
const FORGETS = 0.997;
const QUIETEST = 0.004;

let [bass, deep, loudest] = [0, 0, 0.02];

/** Reads what the player has just given. */
export function measure({ channels }: AudioSample) {
  const frames = channels[0]?.frames;
  if (!frames?.length) return;
  const each = Math.floor(frames.length / MOMENTS);
  const moments = Array.from({ length: MOMENTS }, (_, i) => {
    let sum = 0;
    for (let at = i * each; at < (i + 1) * each; at++) {
      // Twice through the same filter: what is above goes away faster.
      bass += BASS * (frames[at]! - bass);
      deep += BASS * (bass - deep);
      sum += deep * deep;
    }
    const loud = Math.sqrt(sum / each);
    loudest = Math.max(loud, loudest * FORGETS, QUIETEST);
    return loud / loudest;
  });
  heard.set({ id: heard.get().id + 1, ms: (frames.length / RATE) * 1000, moments });
}
