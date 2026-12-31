import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { toast, Toaster } from "sonner";
// Loaded on demand by the app: here at once, so that no test waits for them.
import "@/app-pages";
import "@/components/first-albums";
import "@/components/for-you";
import "@/components/home-today";
import "@/pages/admin";
import "@/pages/duel";
import "@/pages/final";
import "@/pages/mix";
import "@/pages/invite";
import "@/pages/invite-group";
import "@/components/visitor-shell";
import "@/pages/how-it-works";
import "@/pages/how-it-works-layout";
import "@/pages/how-it-works-maths";
import "@/pages/how-it-works-tastes";
import "@/pages/privacy";
import { createRoutes } from "@/app-routes";
import type { Contender, FeaturedMusic, Playlist, RankingMove, Track } from "@choosy/shared/api";
import { createQueryClient } from "@choosy/shared/queries";
import { mondayOf } from "@choosy/shared/weekly-album";

export function track(id: number, over: Partial<Track> = {}): Track {
  return {
    track_id: id,
    title: `Song ${id}`,
    artist: `Artist ${id}`,
    album: "Album",
    duration_sec: 200,
    preview_url: `https://p.test/${id}.mp3`,
    cover_url: null,
    ...over,
  };
}

export const contender = (id: number): Contender => ({
  track: track(id),
  elo_rating: 800,
  matches_played: 0,
});

/** A change in a ranking, from [song, place before, place, rating before, rating]. */
export const move = (track_id: number, rows: [number, number, number, number, number][]): RankingMove => ({
  track_id,
  around: rows.map(([id, place_before, place, rating_before, elo_rating]) => ({ track: track(id), place_before, place, rating_before, elo_rating, matches_played: 5 })),
});

export const playlist = (over: Partial<Playlist> = {}): Playlist => ({
  playlist_id: 1,
  kind: "playlist",
  deezer_id: 99,
  title: "Road trip",
  artist: null,
  creator: null,
  release_date: null,
  description: null,
  nb_people: 0,
  nb_tracks: 4,
  duration_sec: 800,
  picture_med: null,
  picture_big: null,
  own_picture_big: null,
  owner: { user_id: 1, code: "leacode", username: "lea", avatar_design: null, record_skin: null },
  role: "owner",
  is_hidden: false,
  is_archived: false,
  record_skin: null,
  mixed_skin: null,
  synced_at: new Date().toISOString(),
  nb_comparisons: 0,
  placement_progress: 0,
  nb_rounds: 0,
  // Up to the first record, both are the same.
  record_progress: over.placement_progress ?? 0,
  last_duel_at: null,
  ...over,
});

type Handler = (body: unknown) => unknown;

/** Of this week. */
export const weekly: FeaturedMusic = { day: mondayOf(new Date()).toLocaleDateString("sv"), deezer_id: 700, title: "Weekly", artist: "Someone known", album_id: 700, album: "Weekly", cover_url: null };

/** Answers requests by "METHOD /path"; a Response sets its own status. Returns the calls received. */
export function fakeApi(given: Record<string, Handler>) {
  const handlers: Record<string, Handler> = { "GET /home/weeks": () => [weekly], ...given };
  const calls: { key: string; body: unknown }[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const key = `${init.method} ${url.replace("/api/v1", "").split("?")[0]}`;
    const body: unknown = typeof init.body === "string" ? JSON.parse(init.body) : init.body;
    calls.push({ key, body });
    const handler = handlers[key];
    if (!handler) return Response.json({ detail: `No handler for ${key}` }, { status: 404 });
    const answer = await handler(body);
    return answer instanceof Response ? answer : Response.json(answer);
  });
  return calls;
}

export function renderWithClient(path: string) {
  const router = createMemoryRouter(createRoutes(), { initialEntries: [path] });
  const client = createQueryClient(toast.error);
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>,
  );
  return { router, client };
}

export const renderApp = (path: string) => renderWithClient(path).router;
