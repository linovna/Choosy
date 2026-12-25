import type { useRouter } from "expo-router";

/** Closes everything, and leaves on one of the five pages: Home without a name. */
export function goHome(router: ReturnType<typeof useRouter>, page?: string) {
  if (router.canDismiss()) router.dismissAll();
  router.replace(page ? { pathname: "/", params: { page } } : "/");
}
