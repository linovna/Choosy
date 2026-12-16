import { MusicIcon, PauseIcon, PlayIcon, TriangleAlertIcon } from "lucide-react";
import { useState } from "react";
import type { Track } from "@/lib/api";
import { cn } from "@/lib/cn";
import { player, usePreview } from "@/lib/player";

export function Cover({ src, className }: { src: string | null; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <div className={cn("relative aspect-square shrink-0 overflow-hidden rounded-cover bg-muted", className)}>
      {src && src !== broken ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          draggable={false}
          onError={() => setBroken(src)}
          className="size-full object-cover"
        />
      ) : (
        <MusicIcon className="absolute inset-0 m-auto size-1/3 text-muted-foreground/60" aria-hidden />
      )}
    </div>
  );
}

/** Moving bars shown on the preview being played. */
export function Equalizer({ className }: { className?: string }) {
  return (
    <span className={cn("flex h-4 items-end gap-0.5", className)} aria-hidden>
      {[0, 300, 150].map((delay) => (
        <span
          key={delay}
          className="h-full w-1 origin-bottom animate-equalize rounded-full bg-current"
          style={{ animationDelay: `-${delay}ms` }}
        />
      ))}
    </span>
  );
}

const SIZES = {
  sm: { box: "size-9", icon: "size-4", stroke: 3 },
  lg: { box: "size-14 sm:size-16", icon: "size-6 sm:size-7", stroke: 2.5 },
};

interface PreviewButtonProps {
  trackId: number;
  title: string;
  /** Link already known; without it, one is fetched when the button is pressed. */
  url?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
}

/** Round play button, with the preview's progress drawn around it. */
export function PreviewButton({ trackId, title, url, size = "sm", className }: PreviewButtonProps) {
  const { status, progress, fast } = usePreview(trackId);
  const active = status === "playing" || status === "loading";
  const failed = status === "error";
  const { box, icon, stroke } = SIZES[size];
  const Icon = failed ? TriangleAlertIcon : active ? PauseIcon : PlayIcon;

  return (
    <button
      type="button"
      onClick={() => player.toggle(trackId, url)}
      aria-label={failed ? `No preview for ${title}. Try again` : `${active ? "Pause" : "Play"} ${title}`}
      title={failed ? "No preview for this track" : undefined}
      className={cn(
        "relative grid place-items-center rounded-full bg-page/75 text-foreground backdrop-blur-md transition hover:scale-105 hover:bg-page/90 active:scale-95",
        failed && "text-muted-foreground",
        box,
        className,
      )}
    >
      <svg viewBox="0 0 36 36" className={cn("absolute inset-0 -rotate-90", status === "loading" && "animate-pulse")} aria-hidden>
        <circle cx="18" cy="18" r="16" fill="none" strokeWidth={stroke} className="stroke-foreground/15" />
        {status !== "idle" && !failed && (
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset={1 - progress}
            className="stroke-primary-text transition-[stroke-dashoffset] duration-300 ease-linear"
          />
        )}
      </svg>
      {active && fast ? (
        <span className="text-lg font-semibold sm:text-xl" aria-hidden>
          ×2
        </span>
      ) : (
        <Icon className={cn(icon, !failed && "fill-current", !active && !failed && "translate-x-[6%]")} aria-hidden />
      )}
    </button>
  );
}

/** A cover with its play button. */
export function PlayableCover({ track, className }: { track: Pick<Track, "track_id" | "title" | "cover_url">; className?: string }) {
  return (
    <div className="relative">
      <Cover src={track.cover_url} className={cn("w-full", className)} />
      <PreviewButton trackId={track.track_id} title={track.title} className="absolute right-2 bottom-2" />
    </div>
  );
}

/** A track in a short list: small cover, title, one line under it. */
export function TrackRow({ track, detail }: { track: Pick<Track, "title" | "cover_url">; detail: string }) {
  return (
    <li className="flex items-center gap-3">
      <Cover src={track.cover_url} className="size-11 shrink-0 rounded-lg" />
      <div className="min-w-0 text-sm">
        <p className="truncate font-medium">{track.title}</p>
        <p className="truncate text-muted-foreground">{detail}</p>
      </div>
    </li>
  );
}
