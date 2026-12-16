/**
 * The albums offered to someone who has none yet: well known, of every age and style, chosen by hand. They are written
 * here, so that showing them asks nothing of Deezer.
 */

export interface FirstAlbum {
  /** On Deezer. */
  id: number;
  title: string;
  artist: string;
  /** Id of the cover on Deezer. */
  cover: string;
}

export const FIRST_ALBUMS: FirstAlbum[] = [
  { id: 6575789, title: "Random Access Memories", artist: "Daft Punk", cover: "311bba0fc112d15f72c8b5a65f0456c1" },
  { id: 586786102, title: "Hit Me Hard and Soft", artist: "Billie Eilish", cover: "5d284b31cb9ddeb1a0c79aede5a94e1c" },
  { id: 6851659, title: "Racine carrée", artist: "Stromae", cover: "914db9146f330d0a2969d157872da5eb" },
  { id: 96126, title: "Thriller", artist: "Michael Jackson", cover: "f01e09ceb8ad1e96707c1b4aadb5911b" },
  { id: 182811182, title: "Future Nostalgia", artist: "Dua Lipa", cover: "f8364f090ba04f1b19b381ec0390f3e4" },
  { id: 6899610, title: "AM", artist: "Arctic Monkeys", cover: "64e54e307bd5e2bdb27ffeb662fd910d" },
  { id: 97140952, title: "Igor", artist: "Tyler, The Creator", cover: "041ab5ceb6fb6ebf9512966835be9e1b" },
  { id: 71730882, title: "Brol", artist: "Angèle", cover: "4a2360324af313f73b56fd1f7faaac88" },
  { id: 1262014, title: "Nevermind", artist: "Nirvana", cover: "f0282817b697279e56df13909962a54a" },
  { id: 504180521, title: "1989 (Taylor's Version)", artist: "Taylor Swift", cover: "5aad85c12f4c5370d3bbb2e3549d07d9" },
  { id: 49458742, title: "La fête est finie", artist: "Orelsan", cover: "a73297e3ab7ccacfba29d7b958a28fe6" },
  { id: 217795, title: "Back to Black", artist: "Amy Winehouse", cover: "5772b495f0dcdf660d0fc88c4c38a3fa" },
  { id: 12114240, title: "The Dark Side of the Moon", artist: "Pink Floyd", cover: "e635a8510c1a74bc089b3566ebbb9cb8" },
  { id: 340077257, title: "Renaissance", artist: "Beyoncé", cover: "2242a8d11b770d4d617afc02553510a8" },
  { id: 319924157, title: "Harry's House", artist: "Harry Styles", cover: "7ca460e8c5b01391f1bdb316aff7419f" },
  { id: 116180752, title: "Deux frères", artist: "PNL", cover: "6e14fef7ed2c5684a36badd00b693036" },
  { id: 100323, title: "ABBA Gold", artist: "ABBA", cover: "b8b70d474b7a8f27799e0d665e9b737e" },
  { id: 6639397, title: "good kid, m.A.A.d city", artist: "Kendrick Lamar", cover: "beaffccb372735044f4b8252b0cd9c2b" },
  { id: 823933891, title: "The Art of Loving", artist: "Olivia Dean", cover: "b7aaad0f696b5dbfe7f1ebf2c72346a5" },
  { id: 316164367, title: "Un Verano Sin Ti", artist: "Bad Bunny", cover: "b29d1070377b784384c2456093f96a66" },
  { id: 14880659, title: "In Rainbows", artist: "Radiohead", cover: "a175af9b7d329bc678cb4d26fc13d6de" },
  { id: 86994002, title: "Graduation", artist: "Kanye West", cover: "8c6578a2099561992fb7544e6826f767" },
  { id: 6237061, title: "Rumours", artist: "Fleetwood Mac", cover: "9732751ce91d786dcf30069853697078" },
  { id: 42886601, title: "Melodrama", artist: "Lorde", cover: "0c424dbe627530cd06a6fd408baba3f3" },
];

/** Enough to start, quick to import, and far from the number of imports the server allows in a minute. */
export const MAX_PICKS = 6;

export const albumLink = ({ id }: FirstAlbum) => `https://www.deezer.com/album/${id}`;
