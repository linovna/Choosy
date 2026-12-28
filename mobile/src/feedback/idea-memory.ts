import { keepIdeaMemory } from "@choosy/shared/feedback";
import kept from "expo-sqlite/kv-store";

const KEY = "idea-invitation";
/** Kept on this phone, whoever signs in. */
export const ideaMemory = keepIdeaMemory({ read: () => kept.getItemSync(KEY), write: (text) => kept.setItemSync(KEY, text) });
