import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useCallback, useEffect, useId, useRef } from "react";

/** In ms: whoever has not touched the duels for so long has put the phone down. */
const FORGOTTEN = 10 * 60_000;

/** The phone does not go to sleep over what is only listened to. Gives what to call at each touch, which starts the wait again. */
export function useAwake(isOn: boolean) {
  const id = useId();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const rest = useCallback(() => {
    clearTimeout(timer.current);
    void deactivateKeepAwake(id).catch(() => undefined);
  }, [id]);
  const stay = useCallback(() => {
    if (!isOn) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(rest, FORGOTTEN);
    void activateKeepAwakeAsync(id).catch(() => undefined);
  }, [id, isOn, rest]);
  useEffect(() => {
    if (!isOn) return;
    stay();
    return rest;
  }, [isOn, stay, rest]);
  return stay;
}
