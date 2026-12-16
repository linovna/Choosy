/** The code of the signed-in pages. The landing page asks for it early, once the visitor starts signing in. */
export const loadApp = () => import("@/app-pages");

/** The code of the duel page, asked for early too. A failure is for `orReload`, once the visitor goes there. */
export const preloadDuel = () => void import("@/pages/duel").catch(() => undefined);

const RELOADED = "reloaded_version";

/**
 * A tab opened before a deployment asks for files which are gone: reloading gives it the new version. Once per version,
 * named after its main file: if that changes nothing, the cause is elsewhere and the error page shows.
 */
export async function orReload<T>(code: Promise<T>, version = import.meta.url, reload = () => window.location.reload()): Promise<T> {
  try {
    return await code;
  } catch (error) {
    if (!navigator.onLine || sessionStorage.getItem(RELOADED) === version) throw error;
    sessionStorage.setItem(RELOADED, version);
    reload();
    // Nothing to show until the page is replaced.
    return new Promise<never>(() => {});
  }
}
