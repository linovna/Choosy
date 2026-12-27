import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { sendLink } from "@/lib/invites";
import { t } from "@choosy/shared/i18n";

const DONE_MS = 2400;

interface SendButtonProps extends Omit<ComponentProps<typeof Button>, "onClick" | "children"> {
  icon: ReactNode;
  children: string;
  /** Once copied. About as long as the label: the button keeps the width of the longer one. */
  copied: string;
  /** Null while the link is not known yet. */
  message: { text: string; url: string } | null;
}

/** Sends a link or copies it, and says so where one is looking: the icon turns into a tick, drawn by hand, and a wave leaves the button. */
export function SendButton({ icon, children, copied, message, className, ...props }: SendButtonProps) {
  const reduced = useReducedMotion();
  // `count`: another click plays it again.
  const [done, setDone] = useState<{ how: "sent" | "copied"; count: number } | null>(null);
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(null), DONE_MS);
    return () => clearTimeout(timer);
  }, [done]);

  const send = async () => {
    if (!message) return;
    const how = await sendLink(message.text, message.url);
    if (how) setDone((before) => ({ how, count: (before?.count ?? 0) + 1 }));
  };
  const said = done?.how === "sent" ? t("Sent") : copied;
  const swap = "col-start-1 row-start-1 transition duration-300 ease-out-soft motion-reduce:transition-none";

  return (
    <Button {...props} disabled={!message} onClick={() => void send()} className={cn("relative", className)}>
      {done && !reduced && (
        <motion.span
          key={done.count}
          aria-hidden
          className="pointer-events-none absolute -inset-px rounded-full ring-2 ring-primary-text"
          initial={{ opacity: 0.9, scale: 1 }}
          animate={{ opacity: 0, scaleX: 1.07, scaleY: 1.5 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />
      )}
      <span className="grid size-[1.5em] place-items-center" aria-hidden>
        <span className={cn(swap, "grid place-items-center", done && "scale-0 -rotate-90 opacity-0")}>{icon}</span>
        {done && (
          <motion.span
            key={done.count}
            className="col-start-1 row-start-1 grid size-[1.5em] place-items-center rounded-full bg-foreground text-primary"
            initial={reduced ? false : { scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 480, damping: 17 }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">
              <motion.path
                d="M5.5 12.5l4.2 4.2L18.5 7.8"
                // The space after the stroke is longer than the path: otherwise the next one shows as a dot at its end.
                initial={reduced ? false : { pathLength: 0, pathSpacing: 2, opacity: 0 }}
                animate={{ pathLength: 1, pathSpacing: 2, opacity: 1 }}
                transition={{ delay: 0.14, duration: 0.32, ease: "easeOut", opacity: { delay: 0.14, duration: 0.01 } }}
              />
            </svg>
          </motion.span>
        )}
      </span>
      {/* Both words are there, so that the button keeps its width. */}
      <span className="grid min-w-0 justify-items-start overflow-hidden">
        <span aria-hidden={!!done} className={cn(swap, "max-w-full truncate", done && "-translate-y-full opacity-0")}>
          {children}
        </span>
        <span aria-hidden={!done} className={cn(swap, !done && "translate-y-full opacity-0")}>
          {said}
        </span>
      </span>
      <span role="status" className="sr-only">
        {done && said}
      </span>
    </Button>
  );
}
