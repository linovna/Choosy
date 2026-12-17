import { ArrowLeftIcon } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Cover } from "@/components/cover";
import { Button } from "@/components/ui/button";
import { thumbnail } from "@/lib/cover-size";
import { pageBefore } from "@/lib/pages-behind";

/**
 * Does what the button of the browser does: the page before comes back as it was, with its search. Nothing for someone who
 * opened the app on this page. Give it a key when another page of the same kind can follow.
 * `labelled`: it says where it leads, with the cover of that page when it has one.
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
      <Button variant="ghost" size="icon" onClick={back} aria-label="Back" data-tip="Back" className="-ml-2.5">
        <ArrowLeftIcon />
      </Button>
    );
  return (
    <button
      type="button"
      onClick={back}
      aria-label={`Back to ${before.title}`}
      className="group -ml-2.5 flex max-w-80 min-w-0 items-center gap-3 rounded-xl py-1 pr-3 text-left text-sm transition-colors hover:bg-elevated/60"
    >
      <span className="grid size-10 shrink-0 place-items-center text-muted-foreground transition group-hover:-translate-x-0.5 group-hover:text-foreground" aria-hidden>
        <ArrowLeftIcon className="size-5" />
      </span>
      {before.picture && <Cover src={thumbnail(before.picture)} className="-ml-1 size-9 shrink-0 rounded-md" />}
      <span className="min-w-0" aria-hidden>
        <span className="block truncate font-semibold">{before.title}</span>
        {before.detail && <span className="block truncate text-xs text-muted-foreground">{before.detail}</span>}
      </span>
    </button>
  );
}
