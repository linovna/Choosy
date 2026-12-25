import { createQueryClient } from "@choosy/shared/queries";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { focusManager } from "@tanstack/react-query";
import type { PersistQueryClientOptions } from "@tanstack/react-query-persist-client";
import Constants from "expo-constants";
import kept from "expo-sqlite/kv-store";
import { AppState } from "react-native";

const WEEK = 7 * 24 * 3600_000;
/** What the five pages show, there at once when the app opens. Not a duel: its answer may be known since. */
const KEPT = new Set<unknown>(["me", "playlists", "friends", "friend-tastes", "suggestions", "skins", "final", "invite-news", "asks", "friend-activity", "more-from-artist"]);

export const queries = createQueryClient(WEEK);
export const persister = createAsyncStoragePersister({ storage: kept, key: "queries" });

export const persistence: Omit<PersistQueryClientOptions, "queryClient"> = {
  persister,
  maxAge: WEEK,
  // Another version may expect something else from the same answer.
  buster: Constants.expoConfig?.version,
  dehydrateOptions: { shouldDehydrateQuery: ({ queryKey, state }) => state.status === "success" && KEPT.has(queryKey[0]) },
};

// Back to the app, what is on screen is asked again if it is old.
AppState.addEventListener("change", (state) => focusManager.setFocused(state === "active"));
