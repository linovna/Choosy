import { useCallback, useEffect } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";

const PARAM = "full";

/**
 * Whether the page shows something over the whole screen. It is in the address, so that Back leaves it, and comes back to it from a profile.
 * The browser hides its own bars when it can; an iPhone cannot, and then the window of the app is all there is.
 */
export function useFullScreen() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const isOpen = params.has(PARAM);
  const wasOpenedHere = (location.state as { opened?: boolean } | null)?.opened === true;

  const open = () => {
    document.documentElement.requestFullscreen?.().catch(() => {});
    void navigate({ search: `?${PARAM}` }, { state: { opened: true }, preventScrollReset: true });
  };
  const close = useCallback(() => {
    if (wasOpenedHere) void navigate(-1);
    else void navigate({ search: "" }, { replace: true, preventScrollReset: true });
  }, [navigate, wasOpenedHere]);

  useEffect(() => {
    if (!isOpen) return;
    // The browser keeps Escape for itself while its bars are hidden: leaving one leaves the other.
    const onChange = () => !document.fullscreenElement && close();
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [isOpen, close]);
  useEffect(() => {
    if (!isOpen) return;
    return () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, [isOpen]);
  return { isOpen, open, close };
}
