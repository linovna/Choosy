import type { Playlist } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import type { GlassButton } from "@/design/glass";
import { openDeezer } from "@/device/deezer";
import { Bubble, TIP, useBubble } from "@/ranking/bubble";

/** The button that opens the music of the page where one listens to it. */
export const listenTo = (kind: Playlist["kind"], id: number): GlassButton => ({ icon: "deezer", label: t("Listen on Deezer"), onPress: () => openDeezer(kind, id) });

const EDGE = 12;

/** Says what this button does. `right`: from the edge of the screen to its middle. */
export function ListenBubble({ kind, top, right }: { kind: Playlist["kind"]; top: number; right: number }) {
  const { isOpen, close } = useBubble("listen");
  if (!isOpen) return null;
  const words = t(kind === "album" ? "Want to hear the whole album? This opens it on Deezer." : "Want to hear the whole playlist? This opens it on Deezer.");
  return <Bubble words={words} place={{ top, right: EDGE, width: 214 }} tip={{ right: right - EDGE - TIP / 2 }} onClose={close} />;
}
