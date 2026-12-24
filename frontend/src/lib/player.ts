import { useSyncExternalStore } from "react";
import { freshPreview } from "@choosy/shared/previews";
import { previewFromDeezer } from "@/lib/deezer-preview";
import { preferences } from "@/lib/preferences";

export interface PlayerState {
  trackId: number | null;
  status: "idle" | "loading" | "playing" | "paused" | "error";
  /** 0 to 1. */
  progress: number;
  /** Played at twice the speed. */
  fast: boolean;
}

/** A touch screen has its own volume buttons: the app adds no limit, and no mute, that nothing on screen could undo. */
const chosenVolume = () => (window.matchMedia("(pointer: coarse)").matches ? 1 : preferences.get().volume);

const IDLE: PlayerState = { trackId: null, status: "idle", progress: 0, fast: false };

/**
 * The one audio element of the app: starting a preview always stops the previous one,
 * and every play button reads the same state. Preview links expire: whatever started the preview (a button,
 * a key, autoplay), a missing or refused link is replaced by a fresh one, once.
 */
export class PreviewPlayer {
  private audio: HTMLAudioElement;
  private state = IDLE;
  private listeners = new Set<() => void>();
  private endedListeners = new Set<(trackId: number) => void>();
  /** Bumped by each play or stop, so a slow URL lookup cannot start an abandoned track. */
  private request = 0;

  private freshUrl: (trackId: number) => Promise<string>;

  constructor(audio = new Audio(), freshUrl = (trackId: number) => freshPreview(trackId, previewFromDeezer)) {
    this.audio = audio;
    this.freshUrl = freshUrl;
    audio.volume = chosenVolume();
    preferences.subscribe(() => {
      audio.volume = chosenVolume();
    });
    audio.addEventListener("playing", () => this.update({ status: "playing" }));
    audio.addEventListener("ended", () => {
      const { trackId } = this.state;
      this.update({ status: "paused", progress: 0 });
      if (trackId !== null) this.endedListeners.forEach((l) => l(trackId));
    });
    audio.addEventListener("timeupdate", () => {
      if (audio.duration > 0 && !audio.ended) this.update({ progress: audio.currentTime / audio.duration });
    });
    audio.addEventListener("error", () => {
      // While loading, `start` handles the failure: it may still try a fresh link.
      if (this.state.status === "playing") this.update({ status: "error" });
    });
  }

  private update(patch: Partial<PlayerState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  getState = () => this.state;

  /** The track being heard right now: not one that is loading, paused or finished. */
  getPlayingTrackId = () => (this.state.status === "playing" ? this.state.trackId : null);

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Called when a preview reaches its end, not when it is paused or replaced. */
  onEnded = (listener: (trackId: number) => void) => {
    this.endedListeners.add(listener);
    return () => {
      this.endedListeners.delete(listener);
    };
  };

  /** `url` is the link already known, if any. */
  play(trackId: number, url?: string | null) {
    this.audio.pause();
    this.update({ trackId, status: "loading", progress: 0 });
    return this.start(trackId, url && (() => this.load(url)));
  }

  toggle(trackId: number, url?: string | null) {
    const { trackId: current, status } = this.state;
    if (current === trackId && (status === "playing" || status === "loading")) {
      this.request++;
      this.audio.pause();
      this.update({ status: "paused" });
    } else if (current === trackId && status === "paused") {
      void this.start(trackId, () => this.audio.play());
    } else {
      void this.play(trackId, url);
    }
  }

  /** Pauses the preview being heard, or brings back the last one, whatever started it. Nothing without one. */
  toggleCurrent = () => {
    if (this.state.trackId !== null) this.toggle(this.state.trackId);
  };

  /** Three times the speed, to reach the good part sooner, at the same pitch, until told otherwise, even when the preview stops or changes. */
  setFast(fast: boolean) {
    if (fast === this.state.fast) return;
    // A new source goes back to the default rate, so both are set.
    this.audio.defaultPlaybackRate = this.audio.playbackRate = fast ? 2 : 1;
    this.update({ fast });
  }

  private load(url: string) {
    this.audio.src = url;
    return this.audio.play();
  }

  /** Runs `attempt`; without one, or if it fails, plays a fresh link. */
  private async start(trackId: number, attempt?: (() => Promise<void>) | "" | null) {
    const request = ++this.request;
    const failed = (error: unknown) => {
      if (request !== this.request) return true;
      // The browser blocks sound until the first click on the page: not a broken preview.
      if (!(error instanceof DOMException && error.name === "NotAllowedError")) return false;
      this.update({ status: "paused" });
      return true;
    };
    if (attempt) {
      try {
        return await attempt();
      } catch (error) {
        if (failed(error)) return;
        this.update({ status: "loading", progress: 0 });
      }
    }
    try {
      const url = await this.freshUrl(trackId);
      if (request === this.request) await this.load(url);
    } catch (error) {
      if (!failed(error)) this.update({ status: "error" });
    }
  }

  stop() {
    this.request++;
    this.audio.pause();
    this.update({ ...IDLE, fast: this.state.fast });
  }
}

export const player = new PreviewPlayer();

/** State of one track's preview; other tracks always read "idle". */
export function usePreview(trackId: number): PlayerState {
  return useSyncExternalStore(player.subscribe, () => {
    const state = player.getState();
    return state.trackId === trackId ? state : IDLE;
  });
}

/** Like `usePreview`, for what does not show the progress: it changes several times a second. */
export function usePreviewStatus(trackId: number): PlayerState["status"] {
  return useSyncExternalStore(player.subscribe, () => {
    const state = player.getState();
    return state.trackId === trackId ? state.status : "idle";
  });
}

/** The track being heard, if any. Does not change while its preview advances. */
export function usePlayingTrackId(): number | null {
  return useSyncExternalStore(player.subscribe, player.getPlayingTrackId);
}
