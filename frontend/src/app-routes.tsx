import { CompassIcon } from "lucide-react";
import { Link, Navigate, Outlet, useLocation, type RouteObject } from "react-router";
import { AppShell } from "@/components/app-shell";
import { EmptyState, ErrorState } from "@/components/feedback";
import { buttonVariants } from "@/components/ui/button";
import { useIsSignedIn } from "@/lib/queries";
import { FriendsPage } from "@/pages/friends";
import { HomePage } from "@/pages/home";
import { LandingPage } from "@/pages/landing";
import { PlaylistPage } from "@/pages/playlist";
import { ProfileList, ProfileOverview, ProfilePage } from "@/pages/profile";
import { SettingsPage } from "@/pages/settings";

/** Signed out, "/" is the landing page and everything else leads to it. */
function SignedIn() {
  const signedIn = useIsSignedIn();
  const { pathname } = useLocation();
  if (signedIn) return <Outlet />;
  return pathname === "/" ? <LandingPage /> : <Navigate to="/" replace />;
}

function NotFound() {
  return (
    <EmptyState
      icon={<CompassIcon />}
      title="This page doesn't exist"
      action={
        <Link to="/" className={buttonVariants()}>
          Go to your playlists
        </Link>
      }
    />
  );
}

/** Crash while drawing a page, or its code failed to load (an old tab after a deployment). */
function Crash() {
  return <ErrorState error={new Error("This page stopped working. Reloading usually fixes it.")} onRetry={() => window.location.reload()} />;
}

/** A function: the router keeps its own state in the route objects. */
export const createRoutes = (): RouteObject[] => [
  {
    errorElement: <Crash />,
    element: <SignedIn />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: "/", element: <HomePage /> },
          { path: "/playlists/:playlistId", element: <PlaylistPage /> },
          { path: "/friends", element: <FriendsPage /> },
          {
            path: "/u/:username",
            element: <ProfilePage />,
            children: [
              { index: true, element: <ProfileOverview /> },
              { path: "albums", element: <ProfileList key="album" kind="album" /> },
              { path: "playlists", element: <ProfileList key="playlist" kind="playlist" /> },
            ],
          },
          { path: "/settings", element: <SettingsPage /> },
          { path: "*", element: <NotFound /> },
        ],
      },
      {
        path: "/playlists/:playlistId/duel",
        // Loaded on demand: it carries the animation library.
        lazy: { Component: async () => (await import("@/pages/duel")).DuelPage },
      },
    ],
  },
];
