import { isLoaded } from "expo-font";
import type { RecordName } from "@choosy/shared/api";
import { Easing } from "react-native-reanimated";

/** The colours of the site (frontend/src/index.css), and those that only the phone needs. When to use which: docs/mobile-design.md. */
export const colors = {
  page: "#0f0d13",
  card: "#1b191f",
  /** The ground of a sheet. */
  sheet: "#232128",
  raised: "#29272e",
  message: "#44404c",
  text: "#fdfcfe",
  quiet: "rgba(253, 252, 254, 0.66)",
  line: "rgba(255, 255, 255, 0.13)",
  /** What is left to fill, in a bar or a ring. */
  empty: "rgba(255, 255, 255, 0.2)",
  purple: "#a238ff",
  /** Purple that can be read. */
  lilac: "#c78bff",
  /** The song that is heard. */
  heard: "#d9b0ff",
  /** A favourite far ahead of the others. */
  ahead: "#8fe0ff",
  /** Higher, or lower, than in another ranking. */
  rose: "#7fdcae",
  fell: "#ff9a93",
  danger: "#ff8f8f",
  /** Something waits for me: the red of the system, a little darker for its number to be read. */
  waits: "#e5252a",
  /** Glass on a phone that has none, or for someone who asked for less transparency. */
  solidGlass: "#302d37",
} as const;

export const metals: Record<RecordName, string> = { gold: "#f2b93b", platinum: "#a7b1bf", diamond: "#4fc9f5" };
/** A bar and a ring have the colour of the record one has: purple until gold. Platinum is lighter there, or it would be lost on what is left to fill. */
export const metalOf = (record: RecordName | undefined) => (!record ? colors.purple : record === "platinum" ? "#e3eaf4" : metals[record]);

/** What every page keeps free on its sides. */
export const SIDE = 20;
/** The bar of the pages: its height, and what it keeps free around it. */
export const BAR = { height: 64, side: 14, bottom: 20 };
/** What a page keeps free under its end, for the bar not to hide it. */
export const UNDER_BAR = BAR.height + BAR.bottom + 28;

/** In our own build, the system has the font before the app starts, under the name written in its file (`app.json`). Expo Go has to load it. */
const BUILT_IN = "BricolageGrotesque-Bold";
export const IS_FONT_BUILT_IN = isLoaded(BUILT_IN);
export const TITLE_FONT = IS_FONT_BUILT_IN ? BUILT_IN : "BricolageGrotesque_700Bold";

/** Quick at first, then slow: everything that arrives. */
export const soft = Easing.bezier(0.22, 1, 0.36, 1);
/** What a finger lets go of. */
export const spring = { stiffness: 260, damping: 24, mass: 0.9 } as const;
