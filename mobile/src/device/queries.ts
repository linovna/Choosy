import { onLanguage } from "@choosy/shared/i18n";
import { createQueryClient } from "@choosy/shared/queries";
import { focusManager, type QueryClient } from "@tanstack/react-query";
import { AppState } from "react-native";
import { say } from "@/design/message";
import { forgetAnswers, keepAnswers } from "@/device/answers";

/** What the screens show, there at once when one comes back to them, the app closed in between. Of the duels, only the one that waits on Home. */
const KEPT = new Set<unknown>([
  "me", "playlists", "friends", "friend-tastes", "friend-activity", "friend-rankings", "suggestions", "similar-people", "skins", "final", "invite-news", "asks", "put-away", "more-from-artist", "discover", "albums", "profile", "taste-map", "home-today", "waiting-duel",
]);
/** What is searched changes with each letter. */
const SEARCHED = new Set<unknown>(["search", "deezer", "songs"]);

export function keep(client: QueryClient) {
  keepAnswers(
    client,
    ([subject, about]) => KEPT.has(subject) && !SEARCHED.has(about),
    // Not again before they are old: the first is asked to Deezer, the second would change the wall under the eyes.
    ([subject]) => subject === "more-from-artist" || subject === "discover",
  );
  return client;
}

export const queries = keep(createQueryClient(say));

/** Nothing of an account stays on the phone for the next one. */
export function forgetQueries() {
  queries.clear();
  forgetAnswers();
}

// The server says a few things itself, such as the feat of a skin.
onLanguage(() => void queries.invalidateQueries());

// Back to the app, what is on screen is asked again if it is old.
AppState.addEventListener("change", (state) => focusManager.setFocused(state === "active"));
