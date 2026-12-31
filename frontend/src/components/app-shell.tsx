import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChartColumnIcon, ChevronsUpDownIcon, Disc3Icon, HouseIcon, LibraryIcon, LogOutIcon, PlusIcon, SearchIcon, SettingsIcon, UserIcon, UserPlusIcon, UsersIcon } from "lucide-react";
import { memo, Suspense, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useOutletContext } from "react-router";
import { Avatar } from "@/components/avatar";
import { Logo } from "@/components/brand";
import { CreateAccountDialog } from "@/components/create-account-dialog";
import { ImportDialog } from "@/components/import-dialog";
import { RankCover } from "@/components/rank-cover";
import { AllWaiting, NewInCollection, WaitingAtFriends, WaitingAtHome, WaitingRows } from "@/components/waiting";
import { Button, buttonVariants } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import type { Playlist, User } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { t } from "@choosy/shared/i18n";
import { authorOf, byKind } from "@choosy/shared/kinds";
import { onIntent } from "@/lib/intent";
import { preloadDuel } from "@/lib/load-app";
import { profilePath } from "@choosy/shared/profile-path";
import { groupsQuery, playlistsQuery, prefetchPlaylist, useMe } from "@choosy/shared/queries";
import { signOut } from "@/lib/sign-out";
import { maybeSurprise, PAGE_CHANCE } from "@/lib/surprises";
import { useLargeScreen } from "@/lib/wide-screen";

interface ShellContext {
  /** With the link of Deezer that was pasted elsewhere, if one was. */
  openImport: (pasted?: string) => void;
  /** For a guest: the account that keeps their rankings. */
  openSignUp: () => void;
}

export const useShell = () => useOutletContext<ShellContext>();

export function AppShell() {
  const [pasted, setPasted] = useState<string>();
  const [importing, setImporting] = useState(false);
  const [signingUp, setSigningUp] = useState(false);
  const openSignUp = () => setSigningUp(true);
  // Each opening of the dialog starts afresh, without the link and the report of the last import.
  const [openings, setOpenings] = useState(0);
  const { data: me } = useMe();
  const { data: playlists } = useQuery(playlistsQuery);
  const isGrouped = useIsGroupedGuest();
  const isLarge = useLargeScreen();
  const navigate = useNavigate();
  // On the home page the mascot is at its liveliest; elsewhere it leaves room to the content.
  const { pathname } = useLocation();
  // Before the first album, bigger eyes have the page to themselves (`FirstAlbums`).
  const lively = pathname === "/" && playlists?.length !== 0;
  // A while after a page opens: it has its content, and the visitor has stopped expecting anything.
  useEffect(() => maybeSurprise(PAGE_CHANCE, 2500 + Math.random() * 6000), [pathname]);
  // The page of the duels is nearly always next. It carries the animation library: not before this page has its own.
  useEffect(() => {
    const timer = setTimeout(preloadDuel, 1000);
    return () => clearTimeout(timer);
  }, []);
  const openImport = (pasted?: string) => {
    setPasted(pasted);
    setOpenings((n) => n + 1);
    setImporting(true);
  };

  return (
    // A page marked `data-fills` takes the height of the window, no more: what it draws adapts, instead of scrolling.
    <div className="min-h-dvh has-data-fills:flex has-data-fills:h-dvh has-data-fills:flex-col lg:grid! lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 bg-card/60 p-4 lg:flex">
        <Link to="/" className="px-2 pt-2">
          <Logo life={lively ? "lively" : "calm"} follow />
        </Link>
        <nav className="flex min-h-0 flex-1 flex-col gap-1" aria-label={t("Main // the pages")}>
          <NavLink to="/" end className={navClass}>
            <HouseIcon className="size-5" aria-hidden /> {t("Home")}
            <WaitingAtHome className="ml-auto" />
          </NavLink>
          <NavLink to="/albums" className={navClass}>
            <SearchIcon className="size-5" aria-hidden /> {t("Search // a page")}
          </NavLink>
          {me && !me.is_guest && (
            <NavLink to="/friends" className={navClass}>
              <UsersIcon className="size-5" aria-hidden /> {t("Friends")}
              <WaitingAtFriends className="ml-auto" />
            </NavLink>
          )}
          {isGrouped && (
            <NavLink to="/friends/groups" className={navClass}>
              <UsersIcon className="size-5" aria-hidden /> {t("Groups")}
            </NavLink>
          )}
          <NavLink to="/collection" className={navClass}>
            <Disc3Icon className="size-5" aria-hidden /> {t("Collection")}
            <NewInCollection className="ml-auto" />
          </NavLink>
          <div className="relative mt-6">
            <NavLink to="/music" className={navClass}>
              <LibraryIcon className="size-5" aria-hidden /> {t("Your music")}
            </NavLink>
            <Button variant="ghost" size="icon-sm" onClick={() => openImport()} aria-label={t("Import music")} className="absolute top-1/2 right-1 -translate-y-1/2">
              <PlusIcon />
            </Button>
          </div>
          {isLarge && <MusicList playlists={playlists} />}
        </nav>
        {me && <UserMenu user={me} onSignUp={openSignUp} side="top" />}
      </aside>

      <header ref={useScrollAway(playlists?.length !== 0 && pathname !== "/import")} className="sticky top-0 z-30 flex items-center justify-between bg-page/95 px-4 py-3 lg:hidden">
        <Link to="/">
          <Logo life={lively ? "lively" : "calm"} follow />
        </Link>
        <div className="flex items-center gap-2">
          <Link to="/music" aria-label={t("Your music")} className={buttonVariants({ variant: "ghost", size: "icon" })}>
            <LibraryIcon />
          </Link>
          <Link to="/albums" aria-label={t("Search // a page")} className={buttonVariants({ variant: "ghost", size: "icon" })}>
            <SearchIcon />
          </Link>
          {me && <UserMenu user={me} onSignUp={openSignUp} compact />}
        </div>
      </header>

      {/* Clips the colour halo of the playlist page at the edge of the column. */}
      <div className="min-w-0 overflow-x-clip has-data-fills:flex has-data-fills:min-h-0 has-data-fills:flex-1 has-data-fills:flex-col">
        <main className="mx-auto w-full max-w-6xl px-4 pb-16 has-data-fills:flex has-data-fills:min-h-0 has-data-fills:flex-1 has-data-fills:flex-col has-data-fills:pb-4 sm:px-8 lg:pt-8">
          {/* The code of a part of a page may come later than the page: the rest stays. */}
          <Suspense>
            <Outlet context={{ openImport, openSignUp } satisfies ShellContext} />
          </Suspense>
        </main>
      </div>

      <ImportDialog key={openings} pasted={pasted} open={importing} onOpenChange={setImporting} />
      {/* Not only for a guest: the account exists before its last question. */}
      <CreateAccountDialog open={signingUp} onOpenChange={setSigningUp} onSignedIn={() => void navigate("/")} />
    </div>
  );
}

/** One's music, in the side bar. Apart: there may be a hundred, and the shell is drawn again at each change of page. */
const MusicList = memo(function MusicList({ playlists = [] }: { playlists?: Playlist[] }) {
  const client = useQueryClient();
  return (
    // As far as the edge of the side bar, where its scrollbar stays clear of the titles.
    <ul className="scrollbar-slim -mr-4 -ml-1 min-h-0 flex-1 overflow-y-auto pr-2.5 pl-1">
      {byKind(playlists.filter((p) => !p.is_archived)).flatMap(({ items }) => items).map((p) => (
        <li key={p.playlist_id} className="group/item relative">
          <RankCover playlist={p} isSmall isRepeated className="absolute top-1/2 left-3 z-10 -translate-y-1/2" coverClassName="size-12 rounded-lg" />
          <NavLink to={`/playlists/${p.playlist_id}`} className={musicClass} {...onIntent(() => prefetchPlaylist(client, p))}>
            {/* Under the cover, which is a link of its own. */}
            <span className="size-12 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[0.8125rem] font-semibold">{p.title}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {authorOf(p)}
              </span>
            </span>
          </NavLink>
        </li>
      ))}
    </ul>
  );
});

/**
 * On small screens, the top bar leaves with the page as it goes down, and comes back as soon as it goes up. It moves as
 * much as the finger does, without an animation of its own. Not over a wall of covers to pick, whose own bar sticks under it.
 */
function useScrollAway(enabled: boolean) {
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!enabled) return;
    let hidden = 0;
    let last = window.scrollY;
    const move = (by: number) => {
      const { current } = bar;
      if (!current) return;
      hidden = Math.min(Math.max(hidden + by, 0), current.offsetHeight, Math.max(window.scrollY, 0));
      current.style.translate = `0 ${-hidden}px`;
    };
    const scrolled = () => {
      // Past the top or the bottom, an iPhone bounces: not a move of the visitor.
      const now = Math.min(Math.max(window.scrollY, 0), document.documentElement.scrollHeight - window.innerHeight);
      move(now - last);
      last = now;
    };
    const { current } = bar;
    if (current) current.style.translate = "";
    // Reached with the keyboard, it must be seen.
    const show = () => move(-Infinity);
    window.addEventListener("scroll", scrolled, { passive: true });
    current?.addEventListener("focusin", show);
    return () => {
      window.removeEventListener("scroll", scrolled);
      current?.removeEventListener("focusin", show);
    };
  }, [enabled]);
  return bar;
}

function navClass({ isActive }: { isActive: boolean }) {
  return cn(
    "flex items-center gap-3 rounded-xl px-3 py-2 text-[0.9375rem] font-bold transition-colors [&>svg]:transition-colors",
    isActive ? "bg-foreground/10" : "hover:bg-foreground/5 [&:not(:hover)>svg]:text-muted-foreground",
  );
}

/** A line of one's music: its title is always white, so only the background says which one is open. */
function musicClass({ isActive }: { isActive: boolean }) {
  return cn("flex items-center gap-3 rounded-xl px-3 py-1.5 transition-colors", isActive ? "bg-foreground/10" : "group-hover/item:bg-foreground/5");
}

/** A guest has no friend, only the groups whose link they opened: a way back to them. */
function useIsGroupedGuest() {
  const { data: me } = useMe();
  const { data: groups } = useQuery({ ...groupsQuery, enabled: me?.is_guest === true });
  return me?.is_guest === true && (groups?.length ?? 0) > 0;
}

function UserMenu({ user, onSignUp, compact, side }: { user: User; onSignUp: () => void; compact?: boolean; side?: "top" }) {
  const navigate = useNavigate();
  const name = user.is_guest ? t("Guest") : user.username;
  const isGrouped = useIsGroupedGuest();
  return (
    <Menu>
      <MenuTrigger
        aria-label={t("Your account")}
        className="flex items-center gap-3 rounded-2xl p-1 text-left transition-colors hover:bg-foreground/5 data-popup-open:bg-foreground/10 lg:p-2"
      >
        <span className="relative">
          <Avatar person={user} />
          {compact && <AllWaiting className="absolute top-0 right-0 translate-x-1/4 -translate-y-1/4 ring-2 ring-page" />}
        </span>
        {!compact && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{name}</span>
              <span className="block truncate text-xs text-muted-foreground">{user.is_guest ? t("No account yet") : user.email}</span>
            </span>
            <ChevronsUpDownIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </>
        )}
      </MenuTrigger>
      <MenuContent side={side}>
        {compact && <WaitingRows />}
        {!user.is_guest && (
          <MenuItem onClick={() => void navigate(profilePath(user))}>
            <UserIcon /> {t("Your profile")}
          </MenuItem>
        )}
        {/* On large screens, they are in the side bar. */}
        {compact && !user.is_guest && (
          <MenuItem onClick={() => void navigate("/friends")}>
            <UsersIcon /> {t("Friends")}
            <WaitingAtFriends className="ml-auto" />
          </MenuItem>
        )}
        {compact && isGrouped && (
          <MenuItem onClick={() => void navigate("/friends/groups")}>
            <UsersIcon /> {t("Groups")}
          </MenuItem>
        )}
        {compact && (
          <MenuItem onClick={() => void navigate("/collection")}>
            <Disc3Icon /> {t("Collection")}
            <NewInCollection className="ml-auto" />
          </MenuItem>
        )}
        {user.is_guest && (
          <MenuItem onClick={onSignUp}>
            <UserPlusIcon /> {t("Create an account")}
          </MenuItem>
        )}
        <MenuItem onClick={() => void navigate("/settings")}>
          <SettingsIcon /> {t("Settings")}
        </MenuItem>
        {user.is_admin && (
          <MenuItem onClick={() => void navigate("/admin")}>
            <ChartColumnIcon /> {t("Admin")}
          </MenuItem>
        )}
        <MenuItem onClick={signOut}>
          <LogOutIcon /> {t("Sign out")}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
