/** What browsers and phones both have, and the shared code may use. Only what it needs: a new line here is a choice. */

declare class Blob {
  readonly type: string;
}

interface Response {
  headers: { get(name: string): string | null };
  readonly ok: boolean;
  readonly status: number;
  json(): Promise<unknown>;
}

declare function fetch(url: string, init: { method: string; headers: Record<string, string>; body?: string | Blob }): Promise<Response>;

declare function setTimeout(callback: () => void, ms: number): unknown;
declare function clearTimeout(timer: unknown): void;

declare const performance: { now(): number };

declare function requestAnimationFrame(callback: (now: number) => void): number;
declare function cancelAnimationFrame(frame: number): void;
