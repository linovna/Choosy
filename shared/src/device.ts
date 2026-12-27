/** What every request needs from the app it runs in. What only the duels need is in `use-duel.ts`: `DuelTools`. */
export interface Device {
  /** The address of the site, which has the API. Empty on the site itself. */
  site: string;
  /** Where the session is kept. */
  token: {
    read: () => string | null;
    write: (token: string) => void;
    erase: () => void;
    /** Tells when it changes elsewhere than in this app, if that can happen. Returns what ends it. */
    watch?: (listener: () => void) => () => void;
  };
  /** A few choices and habits that stay on this device. */
  kept: { read: (key: string) => string | null; write: (key: string, value: string) => void };
  /** An app that is installed says how old it is. The site is always the last one. */
  version?: string;
  /** The model of the phone, as Apple numbers it: "iPhone19,4". Only added to the totals of a day. */
  model?: string;
  /** The server does not know this version any more. */
  onOutdated?: () => void;
}

let current: Device | undefined;

/** Each app calls it once, before any request. */
export function connect(device: Device) {
  current = device;
}

export function device(): Device {
  if (!current) throw new Error("Call `connect` before using the API.");
  return current;
}
