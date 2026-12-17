import { jobs } from "@/lib/background-jobs";

/** One job, then the page ends it. */
self.onmessage = ({ data: { name, args } }: MessageEvent<{ name: keyof typeof jobs; args: never[] }>) => {
  self.postMessage((jobs[name] as (...args: never[]) => unknown)(...args));
};
