export function VersusTrackPanel({ sideLabel, title, artist, album, coverUrl, previewUrl }) {
  return (
    <div className="flex flex-1 flex-col items-center gap-3 rounded-l border border-divider-main bg-surface-main p-4 shadow-sm md:p-6">
      <span className="text-2xs uppercase tracking-wide text-text-main">{sideLabel}</span>
      <div className="aspect-square w-full max-w-[220px] overflow-hidden rounded-m bg-surface-accent">
        {coverUrl ? (
          <img src={coverUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-icon-secondary">♪</div>
        )}
      </div>
      <div className="w-full text-center">
        <p className="truncate font-body text-l text-text-accent" title={title}>
          {title}
        </p>
        <p className="truncate text-s text-text-main" title={artist}>
          {artist}
        </p>
        <p className="truncate text-s text-text-secondary" title={album}>
          {album}
        </p>
      </div>
      {previewUrl ? (
        <audio controls className="w-full max-w-xs" src={previewUrl} preload="metadata">
          <track kind="captions" />
        </audio>
      ) : (
        <p className="text-s text-text-main">No preview available</p>
      )}
    </div>
  );
}
