/** Under this many, playlists give way to albums, when there are more of those. */
const FEW = 4;

/** What the choice of a Deezer profile opens on: playlists, which nobody thinks of looking for, unless there is hardly any. The songs they love are always worth showing. */
export const opensOn = (nbAlbums: number, nbPlaylists: number, hasLoved = false) => (!hasLoved && nbPlaylists < FEW && nbAlbums > nbPlaylists ? "albums" : "playlists");
