import type { DeezerKind } from "@choosy/shared/api";
import { goesToDeezer } from "@choosy/shared/queries";
import { Linking } from "react-native";

/** Opens the album, the playlist or the song there. */
export function openDeezer(kind: DeezerKind, id: number) {
  goesToDeezer(kind);
  void Linking.openURL(`https://www.deezer.com/${kind}/${id}`);
}
