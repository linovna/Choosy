import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer
} from "react";

const RouterContext = createContext(null);

export function HistoryRouter({ children }) {
  const [, bump] = useReducer((n) => n + 1, 0);

  useEffect(() => {
    const onPop = () => bump();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = useCallback((to, { replace = false } = {}) => {
    if (replace) window.history.replaceState(null, "", to);
    else window.history.pushState(null, "", to);
    bump();
  }, []);

  const pathname = window.location.pathname || "/";
  const search = window.location.search || "";

  const value = useMemo(
    () => ({ pathname, search, navigate }),
    [pathname, search, navigate]
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useHistoryRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error("useHistoryRouter must be used within HistoryRouter");
  return ctx;
}

export function parseLocation(pathname, search) {
  const path = pathname || "/";
  const q = new URLSearchParams(search || "");
  if (path === "/" || path === "") return { name: "login" };
  if (path === "/dashboard") return { name: "dashboard" };
  if (path === "/settings") return { name: "settings" };
  let m = path.match(/^\/playlists\/(\d+)$/);
  if (m) return { name: "playlist", playlistId: Number(m[1]) };
  m = path.match(/^\/versus\/(\d+)$/);
  if (m)
    return {
      name: "versus",
      playlistId: Number(m[1]),
      returnTo: q.get("returnTo") || "/dashboard"
    };
  return { name: "notfound" };
}

export function Link({ to, className, children, onClick, ...rest }) {
  const { navigate } = useHistoryRouter();
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        e.preventDefault();
        onClick?.(e);
        navigate(to);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}
