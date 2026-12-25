import type { useRouter } from "expo-router";

/** Closes everything, and leaves on one of the five pages: Home without a name. */
export function goHome(router: ReturnType<typeof useRouter>, page?: string) {
  // Goes back to the pages when they are under what is open, and takes its place otherwise: someone has just signed in.
  router.dismissTo(page ? { pathname: "/", params: { page } } : "/");
}
