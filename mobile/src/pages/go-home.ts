import { useRouter } from "expo-router";

type Router = ReturnType<typeof useRouter>;

/** Closes everything, and leaves on one of the five pages: Home without a name. */
export function goHome(router: Router, page?: string) {
  // Goes back to the pages when they are under what is open, and takes its place otherwise: someone has just signed in.
  router.dismissTo(page ? { pathname: "/", params: { page } } : "/");
}

/** Leaves a screen for the one it came from. Nothing is under a screen that a link opened with the app: Home then. */
export function goBack(router: Router) {
  if (router.canGoBack()) router.back();
  else goHome(router);
}

/** Closes everything that is over the five pages: the one that was open is there, as it was left. */
export function backToPages(router: Router) {
  if (router.canDismiss()) router.dismissAll();
  else goHome(router);
}

export function useGoBack() {
  const router = useRouter();
  return () => goBack(router);
}
