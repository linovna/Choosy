import type { ArtistSuggestion } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import { useWindowDimensions, View } from "react-native";
import { Part, Shelf } from "@/design/part";
import { Suggested } from "@/home/might-like";
import { useIsShown } from "@/pages/pager";

/** Fewer would leave most of the line empty. */
export const ENOUGH_ALBUMS = 3;

/** The albums of an artist I rank that I do not have. Deezer may be slow to give them: they never push what is being read. */
export function MoreFrom({ artist, albums, onPutAway }: { artist: string | undefined; albums: ArtistSuggestion["albums"]; onPutAway: (albumId: number) => void }) {
  const place = useRef<ComponentRef<typeof View>>(null);
  const { height } = useWindowDimensions();
  const isShown = useIsShown();
  const [isPlaced, setPlaced] = useState(albums.length > 0);
  const isReady = albums.length > 0;
  // Its place is already on screen, or above: it waits for the next time one comes to the page.
  if (isReady && !isShown && !isPlaced) setPlaced(true);
  useLayoutEffect(() => {
    if (isReady && !isPlaced) place.current?.measureInWindow((_x, y) => y > height && setPlaced(true));
  }, [isReady, isPlaced, height]);
  if (!isReady || !isPlaced || !artist) return <View ref={place} collapsable={false} />;
  return (
    <Part title={t("More from {artist}", { artist })}>
      <Shelf>
        {albums.map((album) => (
          <Suggested key={album.album_id} album={album} onPutAway={() => onPutAway(album.album_id)} />
        ))}
      </Shelf>
    </Part>
  );
}
