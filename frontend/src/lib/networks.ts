import type { Socials } from "@/lib/api";

/** The networks a profile can lead to. */
export const NETWORKS: { key: keyof Socials; label: string; url: (handle: string) => string }[] = [
  { key: "instagram", label: "Instagram", url: (handle) => `https://www.instagram.com/${handle}/` },
  { key: "tiktok", label: "TikTok", url: (handle) => `https://www.tiktok.com/@${handle}` },
  { key: "snapchat", label: "Snapchat", url: (handle) => `https://www.snapchat.com/add/${handle}` },
];
