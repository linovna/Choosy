import { useEffect, useEffectEvent } from "react";
import { player } from "@/lib/player";

/** Space kept down longer than this, in ms, is held rather than pressed. */
const HOLD_DELAY = 300;
/** Where a space is written. */
const WRITING = "input:not([type='range'], [type='checkbox'], [type='radio']), textarea";

/** What a press does on the open page, when it knows better than the player what to play. */
let toggleOfPage: (() => void) | null = null;

const toggle = () => (toggleOfPage ?? player.toggleCurrent)();

/** Replaces what Space does while the component is there, or while `enabled`. */
export function useSpaceToggle(onToggle: () => void, enabled: boolean) {
  const press = useEffectEvent(onToggle);
  useEffect(() => {
    if (!enabled) return;
    const own = () => press();
    toggleOfPage = own;
    return () => {
      if (toggleOfPage === own) toggleOfPage = null;
    };
  }, [enabled]);
}

/**
 * Space is for the sound, on every page of someone signed in. Pressed, it pauses the preview or brings it back; held, it
 * plays at three times the speed until released, even if the preview changes meanwhile. Only the release tells them apart,
 * so that is when a press acts.
 *
 * It never presses a button nor scrolls the page, whatever has the focus and even in silence: Enter presses a button.
 * Hence the capture, before any button hears it. Only a text field keeps it.
 */
export function SpaceBar() {
  useEffect(() => {
    let down = false;
    let held = false;
    let timer: number | undefined;
    /** True if Space was down, and released before the delay. */
    const release = () => {
      const pressed = down && !held;
      down = held = false;
      clearTimeout(timer);
      player.setFast(false);
      return pressed;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (!down && (event.target as HTMLElement).closest?.(WRITING)) return;
      // Repeats too: each of them would scroll the page.
      event.preventDefault();
      event.stopPropagation();
      if (down || event.repeat) return;
      down = true;
      timer = window.setTimeout(() => {
        held = true;
        player.setFast(true);
        const { status } = player.getState();
        if (status !== "playing" && status !== "loading") toggle();
      }, HOLD_DELAY);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== "Space" || !down) return;
      // A button is pressed by the release.
      event.preventDefault();
      event.stopPropagation();
      if (release()) toggle();
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    // The release of a key is not heard from another window.
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("blur", release);
      release();
    };
  }, []);
  return null;
}
