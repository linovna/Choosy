import { api, ApiError, session, type FinalResult, type MatchupResult, type Verdict } from "./api";

/** Where an answer goes: one of my rankings, or my final. */
export type Destination = { playlist_id: number } | "final";

export interface Answer {
  to: Destination;
  track_a_id: number;
  track_b_id: number;
  result: Verdict;
  /** The side heard first: it may have an advantage, which has to be measured. */
  first_heard?: "A" | "B";
}

/** What leaves, in order. `key`: made here, so that an answer sent twice counts once. */
type Letter = { key: string } & (({ answer: Answer; replaces?: string }) | { undoes: string; to: Destination });

export interface OutboxEvents {
  saved: (key: string, result: MatchupResult | FinalResult, answer: Answer) => void;
  undone: (key: string) => void;
  /** For good: the ranking is gone, for instance. It will not be sent again. */
  refused: (key: string, error: ApiError, answer: Answer | undefined) => void;
}

export interface Store {
  read: () => string | null;
  write: (text: string) => void;
}

interface Kept {
  letters: Letter[];
  /** What the server calls the last answers saved, for those that undo or replace one. */
  ids: [key: string, comparisonId: number][];
}

/** In ms, after each failure in a row. */
const RETRIES = [1000, 2000, 5000, 15_000, 30_000];
/** Without an answer after this long, it is sent again: its key makes that safe. */
const TIMEOUT = 12_000;
/** Undo does not go back further. */
const IDS = 60;

let made = 0;
/** Not a secret: it only has to be the only one of its kind among my answers. */
const newKey = () => `${Date.now().toString(36)}-${(made++).toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/**
 * The answers on their way to the server. A choice is kept here at once and leaves behind, in order, one at a time: nobody
 * waits for the network, and nothing is lost if the app closes before.
 */
export class Outbox {
  private store: Store;
  private letters: Letter[] = [];
  private ids = new Map<string, number>();
  private listeners = new Set<Partial<OutboxEvents>>();
  /** The one being sent: too late to change it. */
  private sending: string | null = null;
  private failures = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** The duels that the device has for a ranking, which the server must not choose again: "12-31". */
  private waitingFor: (to: Destination) => string[] = () => [];

  constructor(store: Store) {
    this.store = store;
    try {
      const kept = JSON.parse(store.read() ?? "null") as Kept | null;
      if (kept) {
        this.letters = kept.letters;
        this.ids = new Map(kept.ids);
      }
    } catch {
      // Unreadable: nothing to do with it.
    }
  }

  private keep() {
    this.store.write(JSON.stringify({ letters: this.letters, ids: [...this.ids].slice(-IDS) } satisfies Kept));
  }

  subscribe(events: Partial<OutboxEvents>) {
    this.listeners.add(events);
    return () => void this.listeners.delete(events);
  }

  /** `line`: what gives the duels on the device, oldest first, without those answered. */
  ahead(line: (to: Destination) => string[]) {
    this.waitingFor = line;
  }

  /** Not saved yet, oldest first. */
  answersTo(to: Destination): Answer[] {
    return this.letters.flatMap((letter) => ("answer" in letter && letter.key !== this.sending && isSame(letter.answer.to, to) ? [letter.answer] : []));
  }

  get isEmpty() {
    return this.letters.length === 0;
  }

  /** True while the last try failed. */
  get isStuck() {
    return this.failures > 0;
  }

  add(answer: Answer): string {
    return this.put({ key: newKey(), answer });
  }

  /** The answer `key` becomes `result`. Gives the key that it has from now on. */
  change(key: string, result: Verdict, answer: Answer): string {
    const letter = this.letters.find((l) => l.key === key);
    if (letter && "answer" in letter && this.sending !== key) {
      letter.answer = { ...letter.answer, result };
      this.keep();
      return key;
    }
    return this.put({ key: newKey(), answer: { ...answer, result }, replaces: key });
  }

  undo(key: string, to: Destination) {
    const letter = this.letters.find((l) => l.key === key);
    if (letter && "answer" in letter && this.sending !== key) {
      this.letters = this.letters.filter((l) => l !== letter);
      this.keep();
      // What it was going to replace is undone in its place.
      if (letter.replaces) this.undo(letter.replaces, to);
      else this.tell("undone", key);
      return;
    }
    this.put({ key: newKey(), undoes: key, to });
  }

  /** The network is back, or the app is. */
  wake() {
    this.failures = 0;
    void this.send();
  }

  /** Once all the answers are saved, or after a while if they cannot be: what waits for them must not wait for ever. */
  async emptied(patience = 5000) {
    if (this.isEmpty) return;
    await new Promise<void>((resolve) => {
      const check = () => {
        if (!this.isEmpty) return;
        clearTimeout(timer);
        leave();
        resolve();
      };
      const leave = this.subscribe({ saved: check, undone: check, refused: check });
      const timer = setTimeout(() => {
        leave();
        resolve();
      }, patience);
      this.wake();
    });
  }

  /** Someone else signs in: these are not their answers. */
  clear() {
    this.letters = [];
    this.ids.clear();
    this.keep();
  }

  private put(letter: Letter) {
    this.letters.push(letter);
    this.keep();
    if (!this.isStuck) void this.send();
    return letter.key;
  }

  private tell<K extends keyof OutboxEvents>(event: K, ...told: Parameters<OutboxEvents[K]>) {
    for (const listener of [...this.listeners]) (listener[event] as ((...told: Parameters<OutboxEvents[K]>) => void) | undefined)?.(...told);
  }

  private async send() {
    clearTimeout(this.timer);
    const letter = this.letters[0];
    if (this.sending || !letter || session.get() === null) return;
    this.sending = letter.key;
    try {
      const told = await inTime(this.deliver(letter));
      // Emptied meanwhile: the answers of someone who left.
      if (this.letters[0] !== letter) return;
      this.done();
      told();
    } catch (error) {
      if (this.letters[0] !== letter) return;
      if (!(error instanceof ApiError) || !isFinal(error.status)) {
        this.timer = setTimeout(() => void this.send(), RETRIES[Math.min(this.failures, RETRIES.length - 1)]!);
        this.failures++;
        return;
      }
      this.done();
      // Undoing what is no longer there: done.
      if ("undoes" in letter && error.status === 404) this.tell("undone", letter.undoes);
      else this.tell("refused", letter.key, error, "answer" in letter ? letter.answer : undefined);
    } finally {
      this.sending = null;
    }
    void this.send();
  }

  private done() {
    this.letters.shift();
    this.failures = 0;
    this.keep();
  }

  /** Gives what to tell once it has left the box. */
  private async deliver(letter: Letter): Promise<() => void> {
    if ("undoes" in letter) {
      const id = this.ids.get(letter.undoes);
      // Without one, it was refused: nothing to undo.
      if (id !== undefined) await (letter.to === "final" ? api.undoFinalResult(id) : api.undoResult(id));
      return () => this.tell("undone", letter.undoes);
    }
    const { answer, key } = letter;
    const { to, ...body } = answer;
    const line = [...this.answersTo(to).map((a) => `${a.track_a_id}-${a.track_b_id}`), ...this.waitingFor(to)].slice(0, 10);
    const more = { ...body, key, replaces: letter.replaces === undefined ? undefined : this.ids.get(letter.replaces), waiting: line };
    const result = to === "final" ? await api.submitFinalResult(more) : await api.submitResult({ playlist_id: to.playlist_id, ...more });
    this.ids.set(key, result.comparison_id);
    return () => this.tell("saved", key, result, answer);
  }

}

const isSame = (a: Destination, b: Destination) => (a === "final" || b === "final" ? a === b : a.playlist_id === b.playlist_id);

/** Refused for good, unlike a lost connection, a server problem or too many requests. A session that ended keeps them for the next one. */
const isFinal = (status: number) => status >= 400 && status < 500 && status !== 401 && status !== 408 && status !== 429;

function inTime<T>(promise: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new ApiError("The server takes too long.", 0)), TIMEOUT);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}
