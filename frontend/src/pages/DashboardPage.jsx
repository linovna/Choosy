import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import { EditPlaylistModal } from "../components/EditPlaylistModal";
import { ImportPlaylistModal } from "../components/ImportPlaylistModal";
import { PlaylistCard } from "../components/PlaylistCard";
import { PrimaryButton } from "../components/PrimaryButton";
import { Link, useHistoryRouter } from "../router/HistoryRouter";

export function DashboardPage() {
  const { navigate } = useHistoryRouter();
  const [playlists, setPlaylists] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [editPl, setEditPl] = useState(null);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const list = await api.listPlaylists();
      setPlaylists(Array.isArray(list) ? list : []);
    } catch (e) {
      setLoadError(e.message || "Could not load playlists");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const versusHref = (id) => `/versus/${id}?returnTo=${encodeURIComponent("/dashboard")}`;

  return (
    <div className="min-h-screen bg-background px-4 py-6">
      <header className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 border-b border-divider-main pb-4">
        <h1 className="font-heading text-2xl text-text-accent">Your playlists</h1>
        <div className="flex flex-wrap gap-2">
          <PrimaryButton type="button" onClick={() => setImportOpen(true)}>
            Import playlist
          </PrimaryButton>
          <Link
            to="/settings"
            className="rounded-m border border-divider-main px-4 py-2 text-m text-text-accent no-underline transition-colors hover:bg-surface-accent hover:scale-[1.02]"
          >
            Settings
          </Link>
        </div>
      </header>

      <main className="mx-auto mt-6 max-w-3xl">
        {loadError ? <p className="text-s text-primary">{loadError}</p> : null}
        {playlists.length === 0 && !loadError ? (
          <p className="text-m text-text-main">No playlists yet. Import one from Deezer to get started.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {playlists.map((p) => (
              <li key={p.playlist_id}>
                <PlaylistCard
                  playlist={p}
                  onPlay={() => navigate(versusHref(p.playlist_id))}
                  onEdit={() => setEditPl(p)}
                  onDeleted={async () => {
                    try {
                      await api.deletePlaylist(p.playlist_id);
                      await load();
                    } catch (e) {
                      alert(e.message);
                    }
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </main>

      <ImportPlaylistModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => load()}
      />
      <EditPlaylistModal
        open={Boolean(editPl)}
        playlist={editPl}
        onClose={() => setEditPl(null)}
        onSaved={() => load()}
      />
    </div>
  );
}
