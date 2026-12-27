process.env.EXPO_PUBLIC_SITE = "https://choosy.test";

require("react-native-gesture-handler/jestSetup");
jest.mock("react-native-worklets", () => require("react-native-worklets/src/mock"));
jest.mock("react-native-reanimated", () => require("react-native-reanimated/mock"));

// Only the phone knows when it has nothing to do.
globalThis.requestIdleCallback ??= ((then: () => void) => setTimeout(then, 0)) as never;

// What a computer does not have: a keychain, a database, a player, a pager.
jest.mock("expo-secure-store", () => ({ AFTER_FIRST_UNLOCK: 0, getItem: () => null, setItem: jest.fn(), deleteItemAsync: jest.fn(async () => undefined) }));
jest.mock("expo-sqlite/kv-store", () => {
  const kept = new Map<string, string>();
  const store = {
    getItemSync: (key: string) => kept.get(key) ?? null,
    setItemSync: (key: string, value: string) => void kept.set(key, value),
    getItem: async (key: string) => kept.get(key) ?? null,
    setItem: async (key: string, value: string) => void kept.set(key, value),
    removeItem: async (key: string) => void kept.delete(key),
  };
  return { __esModule: true, default: store };
});
jest.mock("expo-sqlite", () => {
  // The base of the answers, with SQLite itself.
  const { DatabaseSync } = require("node:sqlite");
  return {
    openDatabaseSync: () => {
      const db = new DatabaseSync(":memory:");
      const runSync = (sql: string, ...values: never[]) => db.prepare(sql).run(...values);
      return { execSync: (sql: string) => db.exec(sql), getFirstSync: (sql: string, ...values: never[]) => db.prepare(sql).get(...values) ?? null, runSync, runAsync: async (sql: string, ...values: never[]) => runSync(sql, ...values) };
    },
  };
});
jest.mock("react-native-pager-view", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    __esModule: true,
    default: class Pager extends React.Component<{ onPageSelected: (event: { nativeEvent: { position: number } }) => void }> {
      setPage = (position: number) => this.props.onPageSelected({ nativeEvent: { position } });
      setPageWithoutAnimation = this.setPage;
      render = () => React.createElement(View, this.props);
    },
  };
});
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getDevicePushTokenAsync: jest.fn(async () => ({ type: "ios", data: "a".repeat(64) })),
  useLastNotificationResponse: jest.fn(),
  clearLastNotificationResponse: jest.fn(),
  addNotificationReceivedListener: () => ({ remove: jest.fn() }),
  SchedulableTriggerInputTypes: { CALENDAR: "calendar" },
  scheduleNotificationAsync: jest.fn(async () => "id"),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  getPresentedNotificationsAsync: jest.fn(async () => []),
  setBadgeCountAsync: jest.fn(async () => true),
  dismissNotificationAsync: jest.fn(async () => undefined),
}));
// A phone without Apple, unless a test says otherwise.
jest.mock("expo-apple-authentication", () => ({
  isAvailableAsync: jest.fn(async () => false),
  signInAsync: jest.fn(),
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
  AppleAuthenticationButtonType: { CONTINUE: 1 },
  AppleAuthenticationButtonStyle: { WHITE: 0 },
  AppleAuthenticationButton: ({ onPress }: { onPress: () => void }) => {
    const React = require("react");
    const { Pressable } = require("react-native");
    return React.createElement(Pressable, { accessibilityRole: "button", accessibilityLabel: "Continue with Apple", onPress });
  },
}));
jest.mock("expo-crypto", () => ({ CryptoDigestAlgorithm: { SHA256: "SHA-256" }, randomUUID: () => "a question", digestStringAsync: async (_: string, text: string) => `hash of ${text}` }));
// Skia only runs on a phone, and most screens lead to the duels, whose covers it draws.
jest.mock("@/duel/covers", () => ({ coverImage: async () => null, useCoverImage: () => null }));
