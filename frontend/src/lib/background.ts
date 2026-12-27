import type { Jobs } from "@/lib/background-jobs";

/**
 * Runs a long calculation beside the page, which goes on answering meanwhile. Where that is not possible (an old browser, a
 * file that does not load), it runs in the page: slow, but the result is the same.
 */
export async function inBackground<Name extends keyof Jobs>(name: Name, ...args: Parameters<Jobs[Name]>): Promise<ReturnType<Jobs[Name]>> {
  try {
    return await beside(name, args);
  } catch {
    const { jobs } = await import("@/lib/background-jobs");
    return (jobs[name] as (...args: Parameters<Jobs[Name]>) => ReturnType<Jobs[Name]>)(...args);
  }
}

function beside<T>(name: string, args: unknown[]): Promise<T> {
  // `OffscreenCanvas`: the map is also painted there.
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return Promise.reject(new Error("Not supported")); // not shown
  const worker = new Worker(new URL("./background.worker.ts", import.meta.url), { type: "module" });
  return new Promise<T>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<T>) => resolve(data);
    worker.onerror = reject;
    worker.postMessage({ name, args });
  }).finally(() => worker.terminate());
}
