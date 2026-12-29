import type { DeezerKind } from "@choosy/shared/api";
import { goesToDeezer } from "@choosy/shared/queries";
import { Linking } from "react-native";

/** The app of Deezer, or its site for whoever does not have it. */
export const openDeezerApp = () => void Linking.openURL("deezer://www.deezer.com").catch(() => Linking.openURL("https://www.deezer.com"));

/** Opens the album, the playlist or the song there. */
export function openDeezer(kind: DeezerKind, id: number) {
  goesToDeezer(kind);
  void Linking.openURL(`https://www.deezer.com/${kind}/${id}`);
}
