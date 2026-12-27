import { requireNativeModule } from "expo";

interface Native {
  [name: string]: unknown;
}

/**
 * The native side of `expo-sqlite`, which `metro.config.js` puts in place of its own. As it loads, that library asks the system for an
 * extension that this app does not have, and the system looks for it through all that it has loaded: the opening of the app waited for that.
 */
const native = requireNativeModule<Native>("ExpoSQLite");
// A property cannot be changed on what comes from the native side.
export default new Proxy<Native>({}, { get: (_, name) => (name === "bundledExtensions" ? {} : native[name as string]) });
