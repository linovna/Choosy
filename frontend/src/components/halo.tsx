import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/cn";

/** The `ease-out-soft` token of index.css, for animations run by Motion. */
export const EASE_OUT_SOFT = [0.22, 1, 0.36, 1] as const;

interface HaloProps {
  src: string | null | undefined;
  /** How much of the colours shows, 0 to 1. */
  opacity: number;
  className?: string;
}

/**
 * A cover blurred until only its colours are left, behind the content of a page. A new image
 * fades in over the previous one. The parent places it, and clips it if needed.
 */
export function Halo({ src, opacity, className }: HaloProps) {
  return (
    <AnimatePresence>
      {src && (
        <motion.img
          key={src}
          src={src}
          alt=""
          data-slot="halo"
          initial={{ opacity: 0 }}
          animate={{ opacity }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: EASE_OUT_SOFT }}
          // Scaled up, so the edges faded by the blur fall outside.
          className={cn("absolute inset-0 size-full scale-125 object-cover blur-[80px]", className)}
        />
      )}
    </AnimatePresence>
  );
}
