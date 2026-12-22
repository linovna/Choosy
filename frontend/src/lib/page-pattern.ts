import { matchRoutes, type RouteObject } from "react-router";

/**
 * The address of a page without what is personal in it: "/u/lea-7k2pr4xt/albums" becomes "/u/:profile/albums".
 * Visits are counted by these addresses: no username leaves the app, and the visits of a page add up.
 */
export function pagePattern(routes: RouteObject[], url: string): string {
  const { origin, pathname } = new URL(url);
  const paths = (matchRoutes(routes, pathname) ?? []).flatMap(({ route }) => route.path ?? []);
  // A child route gives only the end of its address, or all of it when it starts with "/".
  const pattern = paths.reduce((parent, path) => (path.startsWith("/") ? path : `${parent.replace(/\/$/, "")}/${path}`), "/");
  return origin + pattern;
}
