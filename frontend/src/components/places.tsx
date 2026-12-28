import { useCallback, useLayoutEffect, useRef, type RefCallback } from "react";
import { ScrollRestoration, useLocation, useNavigationType, type Location } from "react-router";

/**
 * Back finds each page where it was left, down the page and along its rows. The router does the first half, only for a page that is as
 * high at once as it was: here, the place is asked for again while the page fills.
 */

const KEY = "choosy_places";
/** Longer, and the page would move under someone who reads it. */
const FILLS_WITHIN = 4000;
const DOWN = "";
/** Where each page of the history was left: down the page, and along each of its rows by their names. */
type Places = Record<string, Record<string, number>>;

function read(): Places {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Places;
  } catch {
    return {};
  }
}

let places: Places | undefined;
const placesOf = (page: string) => ((places ??= read())[page] ??= {});

/** The router calls "default" every page on which the app was opened: another address is another page. */
const nameOf = ({ key, pathname }: Location) => (key === "default" ? pathname : key);

/** Once, around all the pages: one that is taken down and put back would forget everything. */
export function KeepPlaces() {
  const key = nameOf(useLocation());
  const how = useNavigationType();
  const before = useRef(key);

  useLayoutEffect(() => {
    // The same page, whose address says something more: a search, an order.
    if (how === "REPLACE" && before.current !== key) Object.assign(placesOf(key), placesOf(before.current));
    before.current = key;
    const wanted = how === "POP" ? (placesOf(key)[DOWN] ?? 0) : 0;
    let filling = wanted > 0;
    const save = () => {
      if (!filling) placesOf(key)[DOWN] = window.scrollY;
    };
    const stop = () => {
      filling = false;
      growth.disconnect();
    };
    const growth = new ResizeObserver(() => {
      if (!filling) return;
      window.scrollTo(0, wanted);
      if (Math.abs(window.scrollY - wanted) < 2) stop();
    });
    const timer = window.setTimeout(stop, FILLS_WITHIN);
    if (filling) growth.observe(document.body);
    const touches = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    touches.forEach((touch) => window.addEventListener(touch, stop, { passive: true }));
    window.addEventListener("scroll", save, { passive: true });
    return () => {
      stop();
      window.clearTimeout(timer);
      touches.forEach((touch) => window.removeEventListener(touch, stop));
      window.removeEventListener("scroll", save);
    };
  }, [key, how]);

  useLayoutEffect(() => {
    const keep = () => {
      try {
        sessionStorage.setItem(KEY, JSON.stringify(places ?? {}));
      } catch {
        // Without storage, only a reload forgets.
      }
    };
    window.addEventListener("pagehide", keep);
    return () => window.removeEventListener("pagehide", keep);
  }, []);

  return <ScrollRestoration getKey={nameOf} />;
}

/** For a row that scrolls sideways: Back finds it where it was. `name`: another one for each row of a page. */
export function useRowPlace(name: string): RefCallback<HTMLElement> {
  const key = nameOf(useLocation());
  const how = useNavigationType();
  const now = useRef({ key, how });
  useLayoutEffect(() => {
    now.current = { key, how };
  });
  return useCallback(
    (row) => {
      if (!row) return;
      // The effects of a first drawing come after the refs: `now` already holds its values.
      const wanted = now.current.how === "POP" ? placesOf(now.current.key)[name] : undefined;
      if (wanted) row.scrollLeft = wanted;
      const save = () => (placesOf(now.current.key)[name] = row.scrollLeft);
      row.addEventListener("scroll", save, { passive: true });
      return () => row.removeEventListener("scroll", save);
    },
    [name],
  );
}
