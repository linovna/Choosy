import { useSyncExternalStore } from "react";
import { preferences } from "@/lib/preferences";

export interface PlayerState {
  trackId: number | null;
  status: "idle" | "loading" | "playing" | "paused" | "error";
  /** 0 to 1. */
  progress: number;
}

const IDLE: PlayerState = { trackId: null, status: "idle", progress: 0 };

/**
 * The one audio element of the app: starting a preview always stops the previous one,
 * and every play button reads the same state.
 */
export class PreviewPlayer {
  private audio: HTMLAudioElement;
  private state = IDLE;
  private listeners = new Set<() => void>();
  private endedListeners = new Set<(trackId: number) => void>();
  /** Bumped by each play or stop, so a slow URL lookup cannot start an abandoned track. */
  private request = 0;

  constructor(audio = new Audio()) {
    this.audio = audio;
    audio.volume = preferences.get().volume;
    preferences.subscribe(() => {
      audio.volume = preferences.get().volume;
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
      if (this.state.trackId !== null) this.update({ status: "error" });
    });
  }

  private update(patch: Partial<PlayerState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  getState = () => this.state;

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

  /** `source` is a preview URL, or a function that fetches a fresh one. */
  async play(trackId: number, source: string | (() => Promise<string>)) {
    const request = ++this.request;
    this.audio.pause();
    this.update({ trackId, status: "loading", progress: 0 });
    try {
      const url = typeof source === "string" ? source : await source();
      if (request !== this.request) return;
      this.audio.src = url;
      await this.audio.play();
    } catch (error) {
      if (request !== this.request) return;
      // The browser blocks sound until the first click on the page: not a broken preview.
      const blocked = error instanceof DOMException && error.name === "NotAllowedError";
      this.update({ status: blocked ? "paused" : "error" });
    }
  }

  toggle(trackId: number, source: string | (() => Promise<string>)) {
    const { trackId: current, status } = this.state;
    if (current === trackId && (status === "playing" || status === "loading")) {
      this.request++;
      this.audio.pause();
      this.update({ status: "paused" });
    } else if (current === trackId && status === "paused") {
      this.audio.play().catch(() => this.update({ status: "error" }));
    } else {
      void this.play(trackId, source);
    }
  }

  stop() {
    this.request++;
    this.audio.pause();
    this.state = IDLE;
    this.listeners.forEach((l) => l());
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
