import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import { PrimaryButton } from "../components/PrimaryButton";
import { VersusTrackPanel } from "../components/VersusTrackPanel";
import { useHistoryRouter } from "../router/HistoryRouter";

export function VersusPage({ playlistId, returnTo }) {
  const { navigate } = useHistoryRouter();
  const [matchup, setMatchup] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadNext = useCallback(async () => {
    setError("");
    try {
      const next = await api.nextMatchup(playlistId);
      setMatchup(next);
    } catch (e) {
      setMatchup(null);
      setError(e.message || "Could not load matchup");
    }
  }, [playlistId]);

  useEffect(() => {
    loadNext();
  }, [loadNext]);

  const submit = useCallback(
    async (result) => {
      if (!matchup || submitting) return;
      setSubmitting(true);
      setError("");
      try {
        await api.submitMatchupResult({
          playlist_id: playlistId,
          track_a_id: matchup.track_a.track.track_id,
          track_b_id: matchup.track_b.track.track_id,
          result
        });
        await loadNext();
      } catch (e) {
        setError(e.message || "Could not save result");
      } finally {
        setSubmitting(false);
      }
    },
    [matchup, submitting, playlistId, loadNext]
  );

  useEffect(() => {
    const onKey = (e) => {
      if (!matchup || submitting) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        submit("A");
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        submit("B");
      } else if (e.key === "ArrowDown" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        submit("D");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [matchup, submitting, submit]);

  return (
    <div className="min-h-screen bg-background px-4 py-6">
      <div className="mx-auto max-w-5xl">
        <button
          type="button"
          className="text-s text-text-main transition-colors hover:text-primary"
          onClick={() => navigate(returnTo || "/dashboard")}
        >
          ← Back
        </button>
        <h1 className="mt-4 font-heading text-2xl text-text-accent">Which do you prefer?</h1>
        <p className="mt-1 text-s text-text-main">
          Optional: <kbd className="rounded-xs bg-surface-accent px-1">←</kbd> left wins,{" "}
          <kbd className="rounded-xs bg-surface-accent px-1">→</kbd> right wins,{" "}
          <kbd className="rounded-xs bg-surface-accent px-1">↓</kbd> or{" "}
          <kbd className="rounded-xs bg-surface-accent px-1">D</kbd> draw.
        </p>

        {error ? <p className="mt-4 text-s text-primary">{error}</p> : null}

        {matchup ? (
          <>
            <div className="mt-8 flex flex-col gap-6 md:flex-row md:items-stretch">
              <VersusTrackPanel
                sideLabel="Left"
                title={matchup.track_a.track.title}
                artist={matchup.track_a.track.artist}
                album={matchup.track_a.track.album}
                coverUrl={matchup.track_a.cover_image_url}
                previewUrl={matchup.track_a.track.preview_url}
              />
              <VersusTrackPanel
                sideLabel="Right"
                title={matchup.track_b.track.title}
                artist={matchup.track_b.track.artist}
                album={matchup.track_b.track.album}
                coverUrl={matchup.track_b.cover_image_url}
                previewUrl={matchup.track_b.track.preview_url}
              />
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <PrimaryButton type="button" disabled={submitting} onClick={() => submit("A")}>
                Prefer left
              </PrimaryButton>
              <button
                type="button"
                disabled={submitting}
                className="rounded-m border border-divider-main px-4 py-2 text-m text-text-accent transition-colors hover:bg-surface-accent hover:scale-[1.02] active:scale-100 disabled:opacity-50"
                onClick={() => submit("D")}
              >
                Draw
              </button>
              <PrimaryButton type="button" disabled={submitting} onClick={() => submit("B")}>
                Prefer right
              </PrimaryButton>
            </div>
          </>
        ) : !error ? (
          <p className="mt-8 text-text-main">Loading matchup…</p>
        ) : null}
      </div>
    </div>
  );
}
