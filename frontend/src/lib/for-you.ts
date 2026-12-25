import type { Album, Playlist, Reason, Suggestions } from "@choosy/shared/api";
import type { FirstAlbum, Style } from "@/lib/first-albums";
import { normalize } from "@choosy/shared/format";
import { coverUrl } from "@/lib/sample-duels";

/** An album that is not in one's music, and why it is shown. */
export type Pick = Album & { reason: Reason | null };

export const MAX_FOR_YOU = 12;

/** Covers across a laptop: a line with fewer looks forgotten. */
export const FULL_LINE = 6;

/**
 * The music of mine that waits for its first duel, and the new albums. Not enough of the first to fill a line: the new ones
 * complete it (`joined`) instead of having their own (`apart`). The album of the week has its own place on the page.
 */
export function shareLines(waiting: Playlist[], picks: Pick[], week: number) {
  const ready = waiting.filter((p) => p.kind !== "album" || p.deezer_id !== week);
  const others = picks.filter((a) => a.album_id !== week);
  const isShort = ready.length > 0 && ready.length < FULL_LINE;
  return { ready, joined: isShort ? others.slice(0, MAX_FOR_YOU - ready.length) : [], apart: isShort ? [] : others };
}

const same = (title: string, artist: string | null) => `${normalize(title)}/${normalize(artist ?? "")}`;

/** Always the same for one album on one day, 0 to 1: the choice moves from day to day, not at each visit. */
function drawOf(id: number, day: number) {
  const x = Math.sin(id * 12.9898 + day * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * New albums for someone: those the server found a reason for, then well-known ones in the styles they rank (`known`, the
 * list chosen by hand), then what is popular here. One per artist, so that a favourite one does not take the whole row.
 */
export function forYou(playlists: Playlist[], found: Suggestions["albums"], known: FirstAlbum[], day = Math.floor(Date.now() / 86_400_000)): Pick[] {
  const mine = playlists.filter((p) => p.kind === "album");
  const ids = new Set(mine.map((p) => p.deezer_id));
  const titles = new Set(mine.map((p) => same(p.title, p.artist)));
  const artists = new Set<string>();
  const isNew = (album: { title: string; artist: string }) => {
    const artist = normalize(album.artist);
    if (artists.has(artist) || titles.has(same(album.title, album.artist))) return false;
    artists.add(artist);
    return true;
  };

  const picks = [
    ...found.filter((a) => a.reason),
    ...inMyStyles(mine, known.filter((a) => !ids.has(a.id)), known, day),
    ...found.filter((a) => !a.reason),
  ];
  return picks.filter((a) => !ids.has(a.album_id) && isNew(a)).slice(0, MAX_FOR_YOU);
}

/** How much an album loses each time the one it goes with was already given as the reason: all my styles get their turn. */
const REPEATED = 0.25;

/** The closest styles first. Those I play count, an album that is only imported a little. */
function inMyStyles(mine: Playlist[], candidates: FirstAlbum[], known: FirstAlbum[], day: number): Pick[] {
  const stylesOf = (p: Playlist): Style[] => {
    const artist = normalize(p.artist ?? "");
    // Failing the album itself, what its artist does elsewhere.
    return (known.find((a) => a.id === p.deezer_id) ?? known.find((a) => normalize(a.artist) === artist))?.styles ?? [];
  };
  const rated = mine.map((p) => ({ title: p.title, styles: stylesOf(p), weight: p.nb_comparisons > 0 ? 1 + p.placement_progress : 0.3 }));
  const total = rated.reduce((sum, { weight, styles }) => sum + (styles.length && weight), 0);
  if (total === 0) return [];
  const scored = candidates
    .map((album) => {
      // Rap in French is closer to rap in French than to all that is French.
      const links = rated
        .map((r) => ({ title: r.title, share: r.weight * (r.styles.filter((s) => album.styles.includes(s)).length / new Set([...r.styles, ...album.styles]).size || 0) }))
        .filter((l) => l.share > 0)
        .sort((a, b) => b.share - a.share || drawOf(album.id, a.title.length) - drawOf(album.id, b.title.length));
      return { album, because: links[0]?.title, score: links.reduce((sum, l) => sum + l.share, 0) / total + 0.35 * drawOf(album.id, day) };
    })
    .filter((s) => s.because !== undefined);
  const given = new Map<string | undefined, number>();
  const worth = (s: (typeof scored)[number]) => s.score - REPEATED * (given.get(s.because) ?? 0);
  const chosen: typeof scored = [];
  // More than shown: some may be by an artist who is there already.
  while (scored.length > 0 && chosen.length < 2 * MAX_FOR_YOU) {
    const best = scored.reduce((a, b) => (worth(b) > worth(a) ? b : a));
    scored.splice(scored.indexOf(best), 1);
    given.set(best.because, (given.get(best.because) ?? 0) + 1);
    chosen.push(best);
  }
  return chosen.map(({ album, because }) => ({
    album_id: album.id,
    title: album.title,
    artist: album.artist,
    picture_med: coverUrl(album, 250),
    picture_big: coverUrl(album, 500),
    nb_people: 0,
    nb_friends: 0,
    reason: { kind: "taste" as const, title: because!, friends: [], nb_friends: 0 },
  }));
}
