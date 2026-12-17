import { createContext } from "react";

/**
 * The skin of the records around: one's own, or that of the person whose profile is shown. Its name only, as the server
 * gives it: the drawings (`lib/trophies`) come with the pages, not with the landing page.
 */
export const WornSkin = createContext<string | null>(null);

/** The skin of the eyes of the app, in the name and where they are large: always one's own. */
export const WornEyes = createContext<string | null>(null);
