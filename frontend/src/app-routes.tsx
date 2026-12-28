import { t } from "@choosy/shared/i18n";
import { CompassIcon } from "lucide-react";
import { usePrefetchQuery } from "@tanstack/react-query";
import { lazy, Suspense, useState, type ReactNode } from "react";
import { Link, Navigate, Outlet, useLocation, type RouteObject } from "react-router";
import { EmptyState, ErrorState } from "@/components/feedback";
import { HOW_PATH, OPEN_PATHS, PRIVACY_PATH } from "@/components/how-link";
import { buttonVariants } from "@/components/ui/button";
import { finalQuery, meQuery, playlistsQuery, toRankQuery, useIsSignedIn, useMe } from "@choosy/shared/queries";
import { loadApp, orReload } from "@/lib/load-app";
import { KeepPlaces } from "@/components/places";
import { WornEyes, WornSkin } from "@/lib/worn-skin";
import { LandingPage } from "@/pages/landing";

// Apart from the landing page, which a new visitor then gets without waiting for the rest.
const AppShell = lazy(async () => ({ default: (await orReload(loadApp())).AppShell }));
const SpaceBar = lazy(async () => ({ default: (await orReload(loadApp())).SpaceBar }));
const Tips = lazy(async () => ({ default: (await orReload(loadApp())).Tips }));
const VisitorShell = lazy(async () => ({ default: (await orReload(import("@/components/visitor-shell"))).VisitorShell }));
const HomePage = lazy(async () => ({ default: (await orReload(loadApp())).HomePage }));
const MusicPage = lazy(async () => ({ default: (await orReload(loadApp())).MusicPage }));
const PlaylistPage = lazy(async () => ({ default: (await orReload(loadApp())).PlaylistPage }));
const SearchPage = lazy(async () => ({ default: (await orReload(loadApp())).SearchPage }));
const AlbumPage = lazy(async () => ({ default: (await orReload(loadApp())).AlbumPage }));
const DeezerProfilePage = lazy(async () => ({ default: (await orReload(loadApp())).DeezerProfilePage }));
const FriendsPage = lazy(async () => ({ default: (await orReload(loadApp())).FriendsPage }));
const GroupsTab = lazy(async () => ({ default: (await orReload(loadApp())).GroupsTab }));
const GroupPage = lazy(async () => ({ default: (await orReload(loadApp())).GroupPage }));
const GroupRankingsPage = lazy(async () => ({ default: (await orReload(loadApp())).GroupRankingsPage }));
const GroupMusicPage = lazy(async () => ({ default: (await orReload(loadApp())).GroupMusicPage }));
const FriendList = lazy(async () => ({ default: (await orReload(loadApp())).FriendList }));
const AddFriends = lazy(async () => ({ default: (await orReload(loadApp())).AddFriends }));
const TasteMapPage = lazy(async () => ({ default: (await orReload(loadApp())).TasteMapPage }));
const ProfilePage = lazy(async () => ({ default: (await orReload(loadApp())).ProfilePage }));
const ProfileOverview = lazy(async () => ({ default: (await orReload(loadApp())).ProfileOverview }));
const ProfileComparison = lazy(async () => ({ default: (await orReload(loadApp())).ProfileComparison }));
const ProfileList = lazy(async () => ({ default: (await orReload(loadApp())).ProfileList }));
const ProfileCollection = lazy(async () => ({ default: (await orReload(loadApp())).ProfileCollection }));
const CollectionPage = lazy(async () => ({ default: (await orReload(loadApp())).CollectionPage }));
const RecordWall = lazy(async () => ({ default: (await orReload(loadApp())).RecordWall }));
const SkinList = lazy(async () => ({ default: (await orReload(loadApp())).SkinList }));
const EyesList = lazy(async () => ({ default: (await orReload(loadApp())).EyesList }));
const SettingsPage = lazy(async () => ({ default: (await orReload(loadApp())).SettingsPage }));

// On its own: whoever opens a link from a message waits for this page only.
const InviteGroupPage = lazy(async () => ({ default: (await orReload(import("@/pages/invite-group"))).InviteGroupPage }));
const JoinPage = lazy(async () => ({ default: (await orReload(import("@/pages/groups"))).JoinPage }));
const InvitePage = lazy(async () => ({ default: (await orReload(import("@/pages/invite"))).InvitePage }));

function Shell() {
  return useIsSignedIn() ? <OwnShell /> : <VisitorShell />;
}

/** What every page of the shell shows is asked for at the same time as their code. */
function OwnShell() {
  usePrefetchQuery(meQuery);
  usePrefetchQuery(playlistsQuery);
  const { pathname } = useLocation();
  // Not on a later visit: the code of the page is there, and asks by itself.
  const [opensHome] = useState(pathname === "/");
  return (
    <>
      {opensHome && <PrefetchHome />}
      <AppShell />
    </>
  );
}

/** The home page waits for its slowest answer: it is asked for with the others. */
function PrefetchHome() {
  usePrefetchQuery(toRankQuery);
  usePrefetchQuery(finalQuery);
  return null;
}

/** Around all the pages. */
function Root() {
  return (
    <>
      <Outlet />
      <KeepPlaces />
    </>
  );
}

/** Every eye under it wears the skin this person chose. */
function OwnEyes({ children }: { children: ReactNode }) {
  const { data: me } = useMe();
  return <WornEyes value={me?.eyes_skin ?? null}>{children}</WornEyes>;
}

/** Signed out, "/" is the landing page and everything else leads to it, except what anyone may read. */
function SignedIn() {
  const signedIn = useIsSignedIn();
  const { data: me } = useMe();
  const { pathname } = useLocation();
  if (signedIn || OPEN_PATHS.includes(pathname))
    return (
      <WornSkin value={me?.record_skin ?? null}>
        <OwnEyes>
          <Suspense>
            <Outlet />
          </Suspense>
          {signedIn && (
            <Suspense>
              <SpaceBar />
              <Tips />
            </Suspense>
          )}
        </OwnEyes>
      </WornSkin>
    );
  return pathname === "/" ? <LandingPage /> : <Navigate to="/" replace />;
}

function NotFound() {
  return (
    <EmptyState
      icon={<CompassIcon />}
      title={t("This page doesn't exist")}
      action={
        <Link to="/" className={buttonVariants()}>
          {t("Go to your playlists")}
        </Link>
      }
    />
  );
}

/** Crash while drawing a page, or its code failed to load even after `orReload`. */
function Crash() {
  return <ErrorState error={new Error(t("This page stopped working. Reloading usually fixes it."))} onRetry={() => window.location.reload()} />;
}

/** A function: the router keeps its own state in the route objects. */
export const createRoutes = (): RouteObject[] => [
  {
    element: <Root />,
    children: [
      {
        // Signed in or not.
        path: "/i/:token",
        errorElement: <Crash />,
        element: (
          <Suspense>
            <OwnEyes>
              <InvitePage />
            </OwnEyes>
          </Suspense>
        ),
        // Where the page for messaging apps sends a person: that address never gives the page again (backend/app/api/link_preview.py).
        children: [{ path: "open" }],
      },
      {
        path: "/g/:code",
        errorElement: <Crash />,
        element: (
          <Suspense>
            <OwnEyes>
              <JoinPage />
            </OwnEyes>
          </Suspense>
        ),
        children: [{ path: "open" }],
      },
      {
        path: "/i/:token/everyone",
        errorElement: <Crash />,
        element: (
          <Suspense>
            <InviteGroupPage />
          </Suspense>
        ),
      },
      {
        errorElement: <Crash />,
        element: <SignedIn />,
        children: [
          {
            element: <Shell />,
            children: [
              { path: "/", element: <HomePage /> },
              { path: "/music", element: <MusicPage /> },
              { path: "/playlists/:playlistId", element: <PlaylistPage />, children: [{ path: "chart" }, { path: "history" }, { path: "friends/:as?" }, { path: "groups/:code/:as?" }, { path: "everyone/chart?" }] },
              { path: "/import", element: <DeezerProfilePage /> },
              { path: "/albums", element: <SearchPage /> },
              { path: "/albums/:albumId", element: <AlbumPage />, children: [{ path: "chart" }, { path: "friends/:as?" }, { path: "groups/:code/:as?" }] },
              { path: "/groups/:code/rankings", element: <GroupRankingsPage /> },
              { path: "/groups/:code", element: <GroupPage /> },
              { path: "/groups/:code/:kind/:deezerId/:as?", element: <GroupMusicPage /> },
              {
                path: "/friends",
                element: <FriendsPage />,
                children: [
                  { index: true, element: <FriendList /> },
                  { path: "add", element: <AddFriends /> },
                  { path: "map", element: <TasteMapPage /> },
                  { path: "groups", element: <GroupsTab /> },
                ],
              },
              {
                path: "/u/:profile",
                element: <ProfilePage />,
                children: [
                  { index: true, element: <ProfileOverview /> },
                  { path: "compatibility", element: <ProfileComparison /> },
                  { path: "collection", element: <ProfileCollection /> },
                  { path: "albums", element: <ProfileList key="album" kind="album" /> },
                  { path: "playlists", element: <ProfileList key="playlist" kind="playlist" /> },
                ],
              },
              {
                path: "/collection",
                element: <CollectionPage />,
                children: [
                  { index: true, element: <SkinList /> },
                  { path: "eyes", element: <EyesList /> },
                  { path: "records", element: <RecordWall /> },
                ],
              },
              { path: "/settings", element: <SettingsPage /> },
              // On demand: few people read it.
              {
                path: HOW_PATH,
                lazy: { Component: async () => (await orReload(import("@/pages/how-it-works-layout"))).HowItWorksLayout },
                children: [
                  { index: true, lazy: { Component: async () => (await orReload(import("@/pages/how-it-works"))).HowItWorksPage } },
                  { path: "maths", lazy: { Component: async () => (await orReload(import("@/pages/how-it-works-maths"))).HowItWorksMathsPage } },
                  { path: "tastes", lazy: { Component: async () => (await orReload(import("@/pages/how-it-works-tastes"))).HowItWorksTastesPage } },
                ],
              },
              { path: PRIVACY_PATH, lazy: { Component: async () => (await orReload(import("@/pages/privacy"))).PrivacyPage } },
              {
                path: "/admin",
                lazy: { Component: async () => (await orReload(import("@/pages/admin"))).AdminPage },
                children: [
                  { index: true, lazy: { Component: async () => (await orReload(import("@/pages/admin"))).AdminOverview } },
                  { path: "growth", lazy: { Component: async () => (await orReload(import("@/pages/admin"))).AdminGrowth } },
                  { path: "music", lazy: { Component: async () => (await orReload(import("@/pages/admin"))).AdminMusic } },
                  { path: "featured", lazy: { Component: async () => (await orReload(import("@/pages/admin"))).AdminFeatured } },
                  { path: "visits", lazy: { Component: async () => (await orReload(import("@/pages/admin"))).AdminVisits } },
                  { path: "reports", lazy: { Component: async () => (await orReload(import("@/pages/admin"))).AdminReports } },
                  { path: "feedback", lazy: { Component: async () => (await orReload(import("@/pages/admin"))).AdminFeedback } },
                  { path: "system", lazy: { Component: async () => (await orReload(import("@/pages/admin"))).AdminSystem } },
                ],
              },
              { path: "*", element: <NotFound /> },
            ],
          },
          {
            path: "/playlists/:playlistId/duel",
            // Loaded on demand: it carries the animation library.
            lazy: { Component: async () => (await orReload(import("@/pages/duel"))).DuelPage },
          },
          { path: "/final", lazy: { Component: async () => (await orReload(import("@/pages/final"))).FinalPage } },
          { path: "/mix", lazy: { Component: async () => (await orReload(import("@/pages/mix"))).MixPage } },
        ],
      },
    ],
  },
];
