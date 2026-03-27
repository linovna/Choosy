import { useState } from "react";
import { api } from "../api/client";
import { PrimaryButton } from "./PrimaryButton";
import { TextField } from "./TextField";

export function ImportPlaylistModal({ open, onClose, onImported }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingExists, setPendingExists] = useState(null);

  if (!open) return null;

  const reset = () => {
    setValue("");
    setError("");
    setPendingExists(null);
    setLoading(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const runImport = async (overwrite) => {
    setError("");
    setLoading(true);
    try {
      const res = await api.importPlaylist({
        playlist_url_or_id: value.trim(),
        overwrite
      });
      if (res.status === "exists" && !overwrite) {
        setPendingExists(res.playlist);
        setLoading(false);
        return;
      }
      onImported?.(res.playlist);
      handleClose();
    } catch (e) {
      setError(e.message || "Import failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="modal-overlay fixed inset-0 z-20 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-title"
    >
      <div className="w-full max-w-md rounded-l border border-divider-main bg-surface-main p-5 shadow-lg">
        <h2 id="import-title" className="font-heading text-xl text-text-accent">
          Import playlist
        </h2>
        <p className="mt-2 text-s text-text-main">
          Paste a Deezer playlist URL or playlist ID. Tracks are stored for ranking.
        </p>

        {pendingExists ? (
          <div className="mt-4 space-y-3">
            <p className="text-s text-text-main">
              You already have this playlist: <strong className="text-text-accent">{pendingExists.title}</strong>.
              Overwrite it with a fresh import from Deezer?
            </p>
            <div className="flex flex-wrap gap-2">
              <PrimaryButton type="button" disabled={loading} onClick={() => runImport(true)}>
                Overwrite
              </PrimaryButton>
              <button
                type="button"
                className="rounded-m border border-divider-main px-4 py-2 text-m text-text-accent transition-colors hover:bg-surface-accent"
                onClick={() => setPendingExists(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-4">
              <TextField
                label="Playlist URL or ID"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="https://www.deezer.com/playlist/…"
                autoFocus
              />
            </div>
            {error ? <p className="mt-2 text-s text-primary">{error}</p> : null}
            <div className="mt-5 flex flex-wrap gap-2">
              <PrimaryButton type="button" disabled={loading || !value.trim()} onClick={() => runImport(false)}>
                {loading ? "Importing…" : "Import"}
              </PrimaryButton>
              <button
                type="button"
                className="rounded-m border border-divider-main px-4 py-2 text-m text-text-accent transition-colors hover:bg-surface-accent"
                onClick={handleClose}
              >
                Close
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
