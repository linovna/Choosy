import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Wider than any phone held upright. On one that unfolds, a line would otherwise run from one end of the screen to the other. */
const WIDEST = 600;

/** The width that a page has to share out: the screen without what the system keeps at its sides, such as a clock, or the column in its middle. */
export function useRoom() {
  const { width } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  return Math.min(width - left - right, WIDEST);
}

/** Puts something there, whether it follows the others or is placed over them. */
export function useInRoom() {
  const { width } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  const room = useRoom();
  return { width: room, maxWidth: "100%", marginLeft: left + (width - left - right - room) / 2 } as const;
}
