/** Under this many, playlists give way to albums, when there are more of those. */
const FEW = 4;

/** What the choice of a Deezer profile opens on: playlists, which nobody thinks of looking for, unless there is hardly any. */
export const opensOn = (nbAlbums: number, nbPlaylists: number) => (nbPlaylists < FEW && nbAlbums > nbPlaylists ? "albums" : "playlists");
