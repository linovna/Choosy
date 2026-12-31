import { Platform, Share } from "react-native";

/**
 * The share menu of the system, with a link, and whether it was sent. `words`: what it is about. On an iPhone, the link goes alone: with words beside it, AirDrop
 * sends a file of text instead of opening it. Messages show the page behind it, which says the same; an email takes the words as its subject.
 */
export const shareLink = (url: string, words?: string): Promise<boolean> =>
  Share.share(Platform.OS === "ios" ? { url } : { message: words ? `${words} ${url}` : url }, { subject: words }).then(({ action }) => action === Share.sharedAction, () => false);
