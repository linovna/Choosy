import { connect } from "@choosy/shared/device";
import Constants from "expo-constants";
import kept from "expo-sqlite/kv-store";
import * as Device from "expo-device";
import * as SecureStore from "expo-secure-store";
import { outdate } from "@/device/outdated";
import { SITE } from "@/device/site";

const TOKEN_KEY = "choosy_access_token";
const INSTALLED_KEY = "installed";
// Readable while the phone is locked, once it has been opened since it started: a request may end there.
const options: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

/** The keychain outlives the app: installed again, it must not open the account of before. */
function firstToken(): string | null {
  if (kept.getItemSync(INSTALLED_KEY)) return SecureStore.getItem(TOKEN_KEY, options);
  kept.setItemSync(INSTALLED_KEY, "yes");
  void SecureStore.deleteItemAsync(TOKEN_KEY, options);
  return null;
}

// Kept in memory: each request reads it, and the keychain is slow.
let token = firstToken();

connect({
  site: SITE,
  version: Constants.expoConfig?.version,
  model: Device.modelId ?? undefined,
  onOutdated: outdate,
  kept: { read: (key) => kept.getItemSync(key), write: (key, value) => kept.setItemSync(key, value) },
  token: {
    read: () => token,
    write: (next) => {
      token = next;
      SecureStore.setItem(TOKEN_KEY, next, options);
    },
    erase: () => {
      token = null;
      void SecureStore.deleteItemAsync(TOKEN_KEY, options);
    },
  },
});
