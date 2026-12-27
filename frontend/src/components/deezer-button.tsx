import { ArrowUpRightIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { Playlist } from "@choosy/shared/api";
import { DEEZER_LOGO } from "@choosy/shared/deezer-logo";
import { t } from "@choosy/shared/i18n";
import { deezerLink } from "@choosy/shared/kinds";
import { goesToDeezer } from "@choosy/shared/queries";

const KEY = "choosy_deezer_told";
/** The page first settles. */
const TOLD_AFTER = 900;

/** Opens the music of the page in Deezer. The first time someone sees it, a bubble says what it does. */
export function DeezerButton({ kind, deezer_id, size = "lg" }: Pick<Playlist, "kind" | "deezer_id"> & { size?: "md" | "lg" }) {
  const [telling, setTelling] = useState(false);
  useEffect(() => {
    if (localStorage.getItem(KEY)) return;
    const timer = setTimeout(() => {
      localStorage.setItem(KEY, "yes");
      setTelling(true);
    }, TOLD_AFTER);
    return () => clearTimeout(timer);
  }, []);
  // Anywhere: it must not be in the way.
  useEffect(() => {
    if (!telling) return;
    const close = () => setTelling(false);
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", close);
    };
  }, [telling]);
  return (
    <div className="relative">
      <a
        href={deezerLink(kind, deezer_id)}
        target="_blank"
        rel="noreferrer"
        onClick={() => goesToDeezer(kind)}
        aria-label={t("Listen on Deezer")}
        className={cn(buttonVariants({ variant: "secondary", size }), "px-4 sm:px-5")}
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d={DEEZER_LOGO} />
        </svg>
        {"Deezer"} <ArrowUpRightIcon className="max-sm:hidden" />
      </a>
      {telling && (
        <p
          role="status"
          className="absolute top-full right-0 z-30 mt-3 w-60 animate-in rounded-2xl bg-foreground px-4 py-3 text-left text-sm font-medium text-page shadow-2xl duration-300 ease-out-soft fade-in slide-in-from-top-2 after:absolute after:right-10 after:bottom-full after:border-8 after:border-transparent after:border-b-foreground"
        >
          {kind === "album" ? t("Want to hear the whole album? This opens it on Deezer.") : t("Want to hear the whole playlist? This opens it on Deezer.")}
        </p>
      )}
    </div>
  );
}
