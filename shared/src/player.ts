import { useSyncExternalStore } from "react";

export interface PlayerState {
  trackId: number | null;
  status: "idle" | "loading" | "playing" | "paused" | "error";
  /** 0 to 1. */
  progress: number;
  /** Played at twice the speed. */
  fast: boolean;
}

const IDLE: PlayerState = { trackId: null, status: "idle", progress: 0, fast: false };

/** What plays a sound on a device. */
export interface Sound {
  /** Answers once asked to play, and fails if this sound cannot be heard. Without an address, it goes on from where it was paused. */
  play: (url?: string) => Promise<void>;
  pause: () => void;
  /** From now on, for this sound and the next ones, at the same pitch. */
  setFast: (fast: boolean) => void;
  /** Whether it failed only because the device does not let the app play yet. */
  isBlocked?: (error: unknown) => boolean;
  /** Called once, with what to tell the player. `paused`: by the device, for a call. `progress`: from 0 to 1. `failed`: while it was heard. */
  tell: (events: { playing: () => void; paused?: () => void; ended: () => void; progress: (share: number) => void; failed: () => void }) => void;
}

/**
 * The one sound of an app: starting a preview always stops the previous one,
 * and every play button reads the same state. Preview links expire: whatever started the preview (a button,
 * a key, autoplay), a missing or refused link is replaced by a fresh one, once.
 */
export class PreviewPlayer {
  private sound: Sound;
  private state = IDLE;
  private listeners = new Set<() => void>();
  private endedListeners = new Set<(trackId: number) => void>();
  /** Bumped by each play or stop, so a slow URL lookup cannot start an abandoned track. */
  private request = 0;

  private freshUrl: (trackId: number) => Promise<string>;

  constructor(sound: Sound, freshUrl: (trackId: number) => Promise<string>) {
    this.sound = sound;
    this.freshUrl = freshUrl;
    sound.tell({
      playing: () => this.update({ status: "playing" }),
      paused: () => {
        if (this.state.status === "playing") this.update({ status: "paused" });
      },
      ended: () => {
        const { trackId } = this.state;
        this.update({ status: "paused", progress: 0 });
        if (trackId !== null) this.endedListeners.forEach((l) => l(trackId));
      },
      progress: (progress) => this.update({ progress }),
      // While loading, `start` handles the failure: it may still try a fresh link.
      failed: () => {
        if (this.state.status === "playing") this.update({ status: "error" });
      },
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
    this.sound.pause();
    this.update({ trackId, status: "loading", progress: 0 });
    return this.start(trackId, url && (() => this.sound.play(url)));
  }

  toggle(trackId: number, url?: string | null) {
    const { trackId: current, status } = this.state;
    if (current === trackId && (status === "playing" || status === "loading")) {
      this.request++;
      this.sound.pause();
      this.update({ status: "paused" });
    } else if (current === trackId && status === "paused") {
      void this.start(trackId, () => this.sound.play());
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
    this.sound.setFast(fast);
    this.update({ fast });
  }

  /** Runs `attempt`; without one, or if it fails, plays a fresh link. */
  private async start(trackId: number, attempt?: (() => Promise<void>) | "" | null) {
    const request = ++this.request;
    const failed = (error: unknown) => {
      if (request !== this.request) return true;
      if (!this.sound.isBlocked?.(error)) return false;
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
      if (request === this.request) await this.sound.play(url);
    } catch (error) {
      if (!failed(error)) this.update({ status: "error" });
    }
  }

  stop() {
    this.request++;
    this.sound.pause();
    this.update({ ...IDLE, fast: this.state.fast });
  }
}

/** State of one track's preview; other tracks always read "idle". */
export function usePreviewOf(player: PreviewPlayer, trackId: number): PlayerState {
  return useSyncExternalStore(player.subscribe, () => {
    const state = player.getState();
    return state.trackId === trackId ? state : IDLE;
  });
}

/** Like `usePreviewOf`, for what does not show the progress: it changes several times a second. */
export function usePreviewStatusOf(player: PreviewPlayer, trackId: number): PlayerState["status"] {
  return useSyncExternalStore(player.subscribe, () => {
    const state = player.getState();
    return state.trackId === trackId ? state.status : "idle";
  });
}
