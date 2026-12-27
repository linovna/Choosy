import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/** Asked for in the settings of the phone. */
export function useLessTransparency(): boolean {
  const [isAsked, setAsked] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceTransparencyEnabled().then(setAsked);
    const listening = AccessibilityInfo.addEventListener("reduceTransparencyChanged", setAsked);
    return () => listening.remove();
  }, []);
  return isAsked;
}
