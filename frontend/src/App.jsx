import { useEffect } from "react";
import { useAuth } from "./context/AuthContext";
import { DashboardPage } from "./pages/DashboardPage";
import { LoginPage } from "./pages/LoginPage";
import { PlaylistPage } from "./pages/PlaylistPage";
import { SettingsPage } from "./pages/SettingsPage";
import { VersusPage } from "./pages/VersusPage";
import { Link, parseLocation, useHistoryRouter } from "./router/HistoryRouter";

const PROTECTED = new Set(["dashboard", "settings", "playlist", "versus"]);
const PUBLIC_WHEN_LOGGED_OUT = new Set(["login", "notfound"]);

export function App() {
  const { pathname, search, navigate } = useHistoryRouter();
  const { ready, isAuthenticated } = useAuth();
  const route = parseLocation(pathname, search);

  useEffect(() => {
    if (!ready) return;
    if (!isAuthenticated && PROTECTED.has(route.name)) {
      navigate("/", { replace: true });
      return;
    }
    if (isAuthenticated && route.name === "login") {
      navigate("/dashboard", { replace: true });
    }
  }, [ready, isAuthenticated, route.name, navigate]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-text-main">
        Loading…
      </div>
    );
  }

  if (!isAuthenticated && !PUBLIC_WHEN_LOGGED_OUT.has(route.name)) {
    return null;
  }

  switch (route.name) {
    case "login":
      return <LoginPage />;
    case "dashboard":
      return <DashboardPage />;
    case "settings":
      return <SettingsPage />;
    case "playlist":
      return <PlaylistPage playlistId={route.playlistId} />;
    case "versus":
      return <VersusPage playlistId={route.playlistId} returnTo={route.returnTo} />;
    default:
      return (
        <div className="min-h-screen bg-background px-4 py-8 text-text-main">
          <p>Page not found.</p>
          <Link
            to={isAuthenticated ? "/dashboard" : "/"}
            className="mt-4 inline-block text-primary no-underline hover:text-primary-hovered"
          >
            {isAuthenticated ? "Go to dashboard" : "Go to login"}
          </Link>
        </div>
      );
  }
}
