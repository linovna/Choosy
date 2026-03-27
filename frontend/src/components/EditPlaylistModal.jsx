import { useEffect, useState } from "react";
import { api } from "../api/client";
import { PrimaryButton } from "./PrimaryButton";
import { TextField } from "./TextField";

export function EditPlaylistModal({ open, playlist, onClose, onSaved }) {
  const [title, setTitle] = useState("");
  const [pictureMed, setPictureMed] = useState("");
  const [pictureBig, setPictureBig] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (playlist && open) {
      setTitle(playlist.title || "");
      setPictureMed(playlist.picture_med || "");
      setPictureBig(playlist.picture_big || "");
      setError("");
    }
  }, [playlist, open]);

  if (!open || !playlist) return null;

  const handleSave = async () => {
    const t = title.trim();
    if (!t) {
      setError("Title is required.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const body = {
        title: t,
        picture_med: pictureMed.trim() || null,
        picture_big: pictureBig.trim() || null
      };
      const updated = await api.patchPlaylist(playlist.playlist_id, body);
      onSaved?.(updated);
      onClose();
    } catch (e) {
      setError(e.message || "Save failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="modal-overlay fixed inset-0 z-20 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-pl-title"
    >
      <div className="w-full max-w-md rounded-l border border-divider-main bg-surface-main p-5 shadow-lg">
        <h2 id="edit-pl-title" className="font-heading text-xl text-text-accent">
          Edit playlist
        </h2>
        <div className="mt-4 space-y-3">
          <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <TextField
            label="Cover image URL (medium)"
            value={pictureMed}
            onChange={(e) => setPictureMed(e.target.value)}
            placeholder="https://…"
          />
          <TextField
            label="Cover image URL (large)"
            value={pictureBig}
            onChange={(e) => setPictureBig(e.target.value)}
            placeholder="https://…"
          />
        </div>
        {error ? <p className="mt-2 text-s text-primary">{error}</p> : null}
        <div className="mt-5 flex flex-wrap gap-2">
          <PrimaryButton type="button" disabled={loading} onClick={handleSave}>
            {loading ? "Saving…" : "Save"}
          </PrimaryButton>
          <button
            type="button"
            className="rounded-m border border-divider-main px-4 py-2 text-m text-text-accent transition-colors hover:bg-surface-accent"
            onClick={onClose}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
