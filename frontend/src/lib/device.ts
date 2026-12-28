import { connect } from "@choosy/shared/device";

export const TOKEN_KEY = "choosy_access_token";

connect({
  site: "",
  kept: { read: (key) => localStorage.getItem(key), write: (key, value) => localStorage.setItem(key, value) },
  token: {
    read: () => localStorage.getItem(TOKEN_KEY),
    write: (token) => localStorage.setItem(TOKEN_KEY, token),
    erase: () => localStorage.removeItem(TOKEN_KEY),
    // Signed out in another tab.
    watch: (listener) => {
      window.addEventListener("storage", listener);
      return () => window.removeEventListener("storage", listener);
    },
  },
});
