import { requireOptionalNativeModule } from "expo";

/**
 * As it loads, `expo-sqlite` asks the system for an extension that this app does not have, and the system looks for it among all it has
 * loaded: the whole opening of the app waited for that. Answered here instead, so this file has to come before `expo-sqlite`.
 */
const sqlite = requireOptionalNativeModule<object>("ExpoSQLite");
if (sqlite) Object.defineProperty(sqlite, "bundledExtensions", { value: {}, configurable: true });
