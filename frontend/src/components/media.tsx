import { PauseIcon, PlayIcon, TriangleAlertIcon } from "lucide-react";
import { Cover } from "@/components/cover";
import type { Track } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@choosy/shared/cover-size";
import { t } from "@choosy/shared/i18n";
import { player, usePreview } from "@/lib/player";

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
      aria-label={failed ? t("No preview for {title}. Try again", { title }) : active ? t("Pause {title}", { title }) : t("Play {title}", { title })}
      data-tip={failed ? t("No preview for this track") : undefined}
      className={cn(
        // No blur of what is behind: there is one of these on each row of a list, and on covers that move.
        "relative grid place-items-center rounded-full bg-page/80 text-foreground transition hover:scale-105 hover:bg-page/90 active:scale-95",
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
            // In steps too small to be seen: a transition from one to the next would have the page drawn without a pause.
            className="stroke-primary-text"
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
      <Cover src={thumbnail(track.cover_url)} className="size-11 shrink-0 rounded-lg" />
      <div className="min-w-0 text-sm">
        <p className="truncate font-medium">{track.title}</p>
        <p className="truncate text-muted-foreground">{detail}</p>
      </div>
    </li>
  );
}
