import { useEffect, useRef, useState } from "react";
import { formatDurationSec } from "../utils/format";
import { Link } from "../router/HistoryRouter";

export function PlaylistCard({ playlist, onPlay, onEdit, onDeleted }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [menuOpen]);

  const cover = playlist.picture_med || playlist.picture_big;
  const href = `/playlists/${playlist.playlist_id}`;

  return (
    <div className="group relative flex gap-3 rounded-l border border-divider-main bg-surface-main p-3 transition-colors hover:bg-surface-accent">
      <Link
        to={href}
        className="flex min-w-0 flex-1 gap-3 no-underline text-inherit"
        onClick={(e) => {
          if (e.target.closest("[data-card-action]")) e.preventDefault();
        }}
      >
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-s bg-surface-accent">
          {cover ? (
            <img src={cover} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-icon-secondary text-xs">♪</div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-body text-m text-text-accent">{playlist.title}</p>
          <p className="text-s text-text-main">
            {playlist.nb_tracks} tracks · {formatDurationSec(playlist.duration_sec)}
          </p>
        </div>
      </Link>
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          data-card-action
          title="Start ranking"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onPlay?.();
          }}
          className="flex h-9 w-9 items-center justify-center rounded-pill text-icon-primary transition-colors hover:scale-[1.02] hover:bg-icon-disk-hovered active:bg-icon-disk-pressed"
        >
          <span className="text-primary" aria-hidden>
            ▶
          </span>
        </button>
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            data-card-action
            title="More"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setMenuOpen((o) => !o);
            }}
            className="flex h-9 w-9 items-center justify-center rounded-pill text-icon-primary transition-colors hover:scale-[1.02] hover:bg-icon-disk-hovered active:bg-icon-disk-pressed"
          >
            ⋮
          </button>
          {menuOpen ? (
            <ul
              className="absolute right-0 top-full z-10 mt-1 min-w-[10rem] rounded-m border border-divider-main bg-surface-accent py-1 shadow-md"
              role="menu"
            >
              <li>
                <button
                  type="button"
                  role="menuitem"
                  className="w-full px-3 py-2 text-left text-s text-text-accent hover:bg-surface-main"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit?.();
                  }}
                >
                  Edit
                </button>
              </li>
              <li>
                <button
                  type="button"
                  role="menuitem"
                  className="w-full px-3 py-2 text-left text-s text-text-accent hover:bg-surface-main"
                  onClick={() => {
                    setMenuOpen(false);
                    if (window.confirm(`Delete playlist “${playlist.title}”?`)) onDeleted?.();
                  }}
                >
                  Delete
                </button>
              </li>
            </ul>
          ) : null}
        </div>
      </div>
    </div>
  );
}
