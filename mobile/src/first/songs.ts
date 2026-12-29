import { coverUrl } from "@choosy/shared/cover-size";

/** Songs that nearly everyone knows, for the pictures of the introduction. On Deezer. */
export const FIRST_SONGS = [
  { id: 1124841682, title: "Levitating", artist: "Dua Lipa", cover: "f8364f090ba04f1b19b381ec0390f3e4" },
  { id: 3135553, title: "One More Time", artist: "Daft Punk", cover: "5718f7c81c27e0b2417e2a4c45224f8a" },
  { id: 831313, title: "Billie Jean", artist: "Michael Jackson", cover: "f01e09ceb8ad1e96707c1b4aadb5911b" },
  { id: 908604612, title: "Blinding Lights", artist: "The Weeknd", cover: "fd00ebd6d30d7253f813dba3bb1c66a9" },
  { id: 69879250, title: "Papaoutai", artist: "Stromae", cover: "914db9146f330d0a2969d157872da5eb" },
].map((song) => ({ ...song, cover: coverUrl(song, 500) }));
