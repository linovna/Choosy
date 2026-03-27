import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import { PrimaryButton } from "../components/PrimaryButton";
import { formatDurationSec } from "../utils/format";
import { Link, useHistoryRouter } from "../router/HistoryRouter";

export function PlaylistPage({ playlistId }) {
  const { navigate } = useHistoryRouter();
  const [playlist, setPlaylist] = useState(null);
  const [tracks, setTracks] = useState([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [pl, tr] = await Promise.all([
        api.getPlaylist(playlistId),
        api.getPlaylistTracks(playlistId)
      ]);
      setPlaylist(pl);
      setTracks(tr);
    } catch (e) {
      setError(e.message || "Could not load playlist");
    }
  }, [playlistId]);

  useEffect(() => {
    load();
  }, [load]);

  const versusHref = `/versus/${playlistId}?returnTo=${encodeURIComponent(`/playlists/${playlistId}`)}`;

  if (error && !playlist) {
    return (
      <div className="min-h-screen bg-background px-4 py-6">
        <p className="text-primary">{error}</p>
        <Link to="/dashboard" className="mt-4 inline-block text-text-main no-underline hover:text-primary">
          ← Dashboard
        </Link>
      </div>
    );
  }

  if (!playlist) {
    return (
      <div className="min-h-screen bg-background px-4 py-6 text-text-main">
        Loading…
      </div>
    );
  }

  const cover = playlist.picture_big || playlist.picture_med;

  return (
    <div className="min-h-screen bg-background px-4 py-6">
      <div className="mx-auto max-w-4xl">
        <Link
          to="/dashboard"
          className="text-s text-text-main no-underline transition-colors hover:text-primary"
        >
          ← Back to main page
        </Link>

        <header className="mt-6 flex flex-col gap-4 border-b border-divider-main pb-6 sm:flex-row sm:items-end">
          <div className="h-32 w-32 shrink-0 overflow-hidden rounded-m bg-surface-accent">
            {cover ? (
              <img src={cover} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-icon-secondary">♪</div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="font-heading text-3xl text-text-accent">{playlist.title}</h1>
            <p className="mt-1 text-s text-text-main">
              {playlist.nb_tracks} tracks · {formatDurationSec(playlist.duration_sec)}
            </p>
            {playlist.description ? (
              <p className="mt-2 text-s text-text-secondary line-clamp-3">{playlist.description}</p>
            ) : null}
          </div>
          <PrimaryButton type="button" onClick={() => navigate(versusHref)}>
            Start ranking
          </PrimaryButton>
        </header>

        <div className="mt-6 overflow-x-auto rounded-l border border-divider-main">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-divider-main bg-surface-main text-s text-text-main">
                <th className="p-3 font-normal">#</th>
                <th className="p-3 font-normal">Title</th>
                <th className="p-3 font-normal">Artist</th>
                <th className="p-3 font-normal">Album</th>
                <th className="p-3 font-normal">Duration</th>
                <th className="p-3 font-normal">Elo</th>
              </tr>
            </thead>
            <tbody>
              {tracks.map((row, i) => (
                <tr
                  key={row.track.track_id}
                  className="border-b border-divider-main bg-surface-main transition-colors last:border-0 hover:bg-surface-accent"
                >
                  <td className="p-3 text-s text-text-main">{i + 1}</td>
                  <td className="group p-3 font-body text-m text-text-accent">
                    <span
                      className="block max-w-[12rem] truncate group-hover:whitespace-normal group-hover:break-words sm:max-w-xs"
                      title={row.track.title}
                    >
                      {row.track.title}
                    </span>
                  </td>
                  <td className="p-3 text-s text-text-main">
                    <span className="block max-w-[10rem] truncate" title={row.track.artist}>
                      {row.track.artist}
                    </span>
                  </td>
                  <td className="p-3 text-s text-text-secondary">
                    <span className="block max-w-[10rem] truncate" title={row.track.album}>
                      {row.track.album}
                    </span>
                  </td>
                  <td className="p-3 text-s text-text-main">{formatDurationSec(row.track.duration_sec)}</td>
                  <td className="p-3 font-mono text-s text-text-accent">{row.elo_rating.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
