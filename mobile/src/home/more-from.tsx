import type { ArtistSuggestion } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { useRouter } from "expo-router";
import { Part, Shelf } from "@/design/part";
import { Suggested } from "@/home/might-like";

/** Fewer would leave most of the line empty. */
export const ENOUGH_ALBUMS = 3;

/** The albums of an artist I rank that I do not have. */
export function MoreFrom({ artist, albums, onPutAway }: { artist: string; albums: ArtistSuggestion["albums"]; onPutAway: (albumId: number) => void }) {
  const router = useRouter();
  return (
    <Part title={t("More from {artist}", { artist })} more={{ title: t("See all"), onPress: () => router.push({ pathname: "/artist", params: { name: artist } }) }}>
      <Shelf>
        {albums.map((album) => (
          <Suggested key={album.album_id} album={album} hasArtist={false} onPutAway={() => onPutAway(album.album_id)} />
        ))}
      </Shelf>
    </Part>
  );
}
