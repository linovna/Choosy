/** What Deezer writes when it is nobody in particular: these have no albums of their own. */
const NOBODY = ["Various Artists", "Unknown artist"]; // not shown
export const isSomeone = (artist: string) => !NOBODY.includes(artist);
