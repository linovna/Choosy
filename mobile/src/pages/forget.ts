import { useEffect, useEffectEvent, useRef } from "react";
import { AppState } from "react-native";
import { useIsCurrent } from "@/pages/pager";

/** Away for longer than that, in ms, one comes back for something else. The same for all that is searched, filtered or sorted. */
export const FORGOTTEN_AFTER = 30 * 60_000;

/**
 * A page of the five is never taken down: what was typed and chosen there would stay until the app is closed. `forget` runs as one comes back to
 * it, or to the app, after a long time away. What opened from the page, such as a ranking, is not away.
 */
export function useForget(forget: () => void) {
  const isCurrent = useIsCurrent();
  const leftAt = useRef<number | null>(null);
  const onForget = useEffectEvent(forget);
  useEffect(() => {
    const leave = () => void (leftAt.current ??= Date.now());
    const comeBack = () => {
      const isOver = leftAt.current !== null && Date.now() - leftAt.current > FORGOTTEN_AFTER;
      leftAt.current = null;
      if (isOver) onForget();
    };
    if (!isCurrent) return leave();
    comeBack();
    const watch = AppState.addEventListener("change", (state) => (state === "active" ? comeBack() : leave()));
    return () => watch.remove();
  }, [isCurrent]);
}
