import { toast } from "sonner";
import type { Playlist } from "@choosy/shared/api";
import { authorOf } from "@choosy/shared/kinds";

export const invitePath = (token: string) => `/i/${encodeURIComponent(token)}`;
/** Everyone who answered it. */
export const groupPath = (token: string) => `${invitePath(token)}/everyone`;
/** Goes with the link. */
export const inviteText = (playlist: Playlist) => {
  const by = authorOf(playlist);
  return `I ranked ${playlist.title}${playlist.kind === "album" && by ? ` by ${by}` : ""}. Would you agree?`;
};
export const inviteUrl = (token: string) => window.location.origin + invitePath(token);

const KEY = "choosy_pending_invites";

function read(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

/** The links opened whose comparison has not been seen yet, by ranking: it comes at the first pause of the duels. */
export const pendingInvite = {
  of: (playlistId: number): string | undefined => read()[playlistId],
  remember: (playlistId: number, token: string) => localStorage.setItem(KEY, JSON.stringify({ ...read(), [playlistId]: token })),
  forget(playlistId: number) {
    const others = read();
    delete others[playlistId];
    localStorage.setItem(KEY, JSON.stringify(others));
  },
};

/** The share menu of a phone has the messages and Instagram. That of a computer has next to nothing: a copied link is better. */
export const hasShareMenu = () => typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches;

export async function sendLink(text: string, url: string): Promise<"sent" | "copied" | null> {
  if (hasShareMenu()) {
    try {
      await navigator.share({ text, url });
      return "sent";
    } catch (error) {
      // Closed without choosing anyone. Anything else: the link can still be copied.
      if (error instanceof DOMException && error.name === "AbortError") return null;
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return "copied";
  } catch {
    toast.error(`The link could not be copied: ${url}`, { duration: 20_000 });
    return null;
  }
}
