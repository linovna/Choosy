import { useEffect } from "react";
import { Keyboard, Platform, type KeyboardEvent } from "react-native";
import { Easing, useSharedValue, withTiming } from "react-native-reanimated";

/** The way the keyboard says that it comes and goes, before it does where the system allows it. */
const [COMES, GOES] = Platform.OS === "ios" ? (["keyboardWillShow", "keyboardWillHide"] as const) : (["keyboardDidShow", "keyboardDidHide"] as const);
/** From one field to the next, the keyboard leaves and comes back: nothing moves for that, in ms. */
const PASSES = 120;
/** Close to the movement of the keyboard itself. */
const easing = Easing.bezier(0.38, 0.7, 0.125, 1);

/** The height that the keyboard takes at the bottom of the screen, following it. */
export function useKeyboard() {
  const height = useSharedValue(Keyboard.metrics()?.height ?? 0);
  useEffect(() => {
    let leaving: ReturnType<typeof setTimeout>;
    const follow = (to: number, { duration }: KeyboardEvent) => height.set(withTiming(to, { duration: duration || 250, easing }));
    const comes = Keyboard.addListener(COMES, (event) => {
      clearTimeout(leaving);
      follow(event.endCoordinates.height, event);
    });
    const goes = Keyboard.addListener(GOES, (event) => {
      clearTimeout(leaving);
      leaving = setTimeout(() => follow(0, event), PASSES);
    });
    return () => {
      clearTimeout(leaving);
      comes.remove();
      goes.remove();
    };
  }, [height]);
  return height;
}
