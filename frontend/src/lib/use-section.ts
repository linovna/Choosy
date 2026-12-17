import { useLocation } from "react-router";

/**
 * The address of another ranking of the same music, on the section one is looking at: "Everyone" stays "Everyone". A section that the
 * other ranking does not have shows its list, and comes back on the way back.
 */
export function useSameSection() {
  const [, page, , section] = useLocation().pathname.split("/");
  return (playlistId: number) => `/playlists/${playlistId}${page === "playlists" && section ? `/${section}` : ""}`;
}
