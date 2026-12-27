import kept from "expo-sqlite/kv-store";

const KEY = "pending-invites";

function read(): Record<string, string> {
  try {
    return JSON.parse(kept.getItemSync(KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

/** The links opened whose answer has not been seen yet, by ranking: it comes at the first pause of the duels. */
export const pendingInvite = {
  of: (playlistId: number): string | undefined => read()[playlistId],
  remember: (playlistId: number, token: string) => kept.setItemSync(KEY, JSON.stringify({ ...read(), [playlistId]: token })),
  forget(playlistId: number) {
    const { [playlistId]: gone, ...others } = read();
    if (gone !== undefined) kept.setItemSync(KEY, JSON.stringify(others));
  },
};
