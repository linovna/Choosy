import { useQuery } from "@tanstack/react-query";
import { ChevronsUpDownIcon, HouseIcon, LogOutIcon, PlusIcon, SettingsIcon, UserPlusIcon } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, Outlet, ScrollRestoration, useNavigate, useOutletContext } from "react-router";
import { Logo } from "@/components/brand";
import { ImportDialog } from "@/components/import-dialog";
import { Cover } from "@/components/media";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { session, type User } from "@/lib/api";
import { cn } from "@/lib/cn";
import { player } from "@/lib/player";
import { playlistsQuery, useMe } from "@/lib/queries";

interface ShellContext {
  openImport: () => void;
}

export const useShell = () => useOutletContext<ShellContext>();

export function AppShell() {
  const [importing, setImporting] = useState(false);
  const { data: me } = useMe();
  const { data: playlists } = useQuery(playlistsQuery);
  const openImport = () => setImporting(true);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 bg-card/60 p-4 lg:flex">
        <Link to="/" className="px-2 pt-2">
          <Logo />
        </Link>
        <nav className="flex min-h-0 flex-1 flex-col gap-1" aria-label="Main">
          <NavLink to="/" end className={navClass}>
            <HouseIcon className="size-5" aria-hidden /> Home
          </NavLink>
          <NavLink to="/settings" className={navClass}>
            <SettingsIcon className="size-5" aria-hidden /> Settings
          </NavLink>
          <div className="mt-6 mb-1 flex items-center justify-between pl-3">
            <p className="text-sm font-semibold text-muted-foreground">Your playlists</p>
            <Button variant="ghost" size="icon-sm" onClick={openImport} aria-label="Import a playlist">
              <PlusIcon />
            </Button>
          </div>
          <ul className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
            {playlists?.map((p) => (
              <li key={p.playlist_id}>
                <NavLink to={`/playlists/${p.playlist_id}`} className={navClass}>
                  <Cover src={p.picture_med} className="size-9 rounded-lg" />
                  <span className="min-w-0 truncate">{p.title}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        {me && <UserMenu user={me} side="top" />}
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between bg-page/85 px-4 py-3 backdrop-blur-lg lg:hidden">
        <Link to="/">
          <Logo />
        </Link>
        {me && <UserMenu user={me} compact />}
      </header>

      {/* Clips the colour halo of the playlist page at the edge of the column. */}
      <div className="min-w-0 overflow-x-clip">
        <main className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-8 lg:pt-8">
          <Outlet context={{ openImport } satisfies ShellContext} />
        </main>
      </div>

      <ImportDialog open={importing} onOpenChange={setImporting} />
      <ScrollRestoration />
    </div>
  );
}

function navClass({ isActive }: { isActive: boolean }) {
  return cn(
    "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors",
    isActive ? "bg-foreground/10 text-foreground" : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
  );
}

function UserMenu({ user, compact, side }: { user: User; compact?: boolean; side?: "top" }) {
  const navigate = useNavigate();
  const signOut = () => {
    player.stop();
    session.clear();
  };
  const name = user.is_guest ? "Guest" : user.username;
  return (
    <Menu>
      <MenuTrigger
        aria-label="Your account"
        className="flex items-center gap-3 rounded-2xl p-1 text-left transition-colors hover:bg-foreground/5 data-popup-open:bg-foreground/10 lg:p-2"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/25 font-display font-extrabold text-primary-text">
          {name.charAt(0).toUpperCase()}
        </span>
        {!compact && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{name}</span>
              <span className="block truncate text-xs text-muted-foreground">{user.is_guest ? "Demo, 24 hours" : user.email}</span>
            </span>
            <ChevronsUpDownIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </>
        )}
      </MenuTrigger>
      <MenuContent side={side}>
        {user.is_guest && (
          <MenuItem onClick={() => void navigate("/settings")}>
            <UserPlusIcon /> Create an account
          </MenuItem>
        )}
        <MenuItem onClick={() => void navigate("/settings")}>
          <SettingsIcon /> Settings
        </MenuItem>
        <MenuItem onClick={signOut}>
          <LogOutIcon /> Sign out
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
