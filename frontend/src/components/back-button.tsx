import { t } from "@choosy/shared/i18n";
import { ArrowLeftIcon } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { pageBefore } from "@/lib/pages-behind";

/**
 * Does what the button of the browser does: the page before comes back as it was, with its search. Nothing for someone who
 * opened the app on this page. Give it a key when another page of the same kind can follow.
 * `labelled`: it says where it leads, in words: a picture beside it would compete with that of the page.
 */
export function BackButton({ labelled = false }: { labelled?: boolean }) {
  const navigate = useNavigate();
  // The router calls "default" the page the app was opened on. Read once: changing tab gives the page another name.
  const { key } = useLocation();
  const [cameFromTheApp] = useState(key !== "default");
  const [before] = useState(() => (labelled ? pageBefore() : undefined));
  if (!cameFromTheApp) return null;
  const back = () => void navigate(-1);
  if (!before)
    return (
      <Button variant="ghost" size="icon" onClick={back} aria-label={t("Back")} data-tip={t("Back")} className="-ml-2.5">
        <ArrowLeftIcon />
      </Button>
    );
  return (
    <button
      type="button"
      onClick={back}
      aria-label={t("Back to {page}", { page: before })}
      className="group -ml-2.5 flex h-10 max-w-80 min-w-0 items-center gap-1 rounded-full pr-4 text-sm font-semibold text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground"
    >
      <span className="grid size-10 shrink-0 place-items-center transition-transform group-hover:-translate-x-0.5" aria-hidden>
        <ArrowLeftIcon className="size-5" />
      </span>
      <span aria-hidden className="truncate">{before}</span>
    </button>
  );
}
