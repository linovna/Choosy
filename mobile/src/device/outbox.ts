import "@/device/connect";
import { session } from "@choosy/shared/api";
import { Outbox } from "@choosy/shared/outbox";
import kept from "expo-sqlite/kv-store";
import { AppState } from "react-native";

const KEY = "outbox";

/** My answers on their way to the server. They outlive the app: it may be closed in a tunnel. */
export const outbox = new Outbox({ read: () => kept.getItemSync(KEY), write: (text) => kept.setItemSync(KEY, text) });

AppState.addEventListener("change", (state) => state === "active" && outbox.wake());
session.subscribe(() => session.get() !== null && outbox.wake());
// Those of the last time.
outbox.wake();
