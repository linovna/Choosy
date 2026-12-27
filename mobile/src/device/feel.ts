import * as Haptics from "expo-haptics";

const ignored = () => undefined;

/** The three vibrations of the app, and nothing else vibrates. */
export const feel = {
  /** Something answered the finger: a page changed, a song began. */
  touch: () => void Haptics.selectionAsync().catch(ignored),
  /** A choice is made. */
  choice: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(ignored),
  /** Something was won. */
  win: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(ignored),
};
