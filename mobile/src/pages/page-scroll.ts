import { createContext, type RefObject } from "react";

export type ScrollToTop = () => void;

/** Where a page puts how to go back to its top, which a second touch on its name in the bar does. */
export const PageScroll = createContext<RefObject<ScrollToTop | null>>({ current: null });
