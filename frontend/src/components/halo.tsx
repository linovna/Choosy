import { useState } from "react";
import { cn } from "@/lib/cn";

/** Images on screen at once: those still fading out, if the covers change fast, and the current one. */
const LAYERS = 3;

interface HaloProps {
  src: string | null | undefined;
  /** How much of the colours shows, 0 to 1. */
  opacity: number;
  className?: string;
}

/**
 * A cover blurred until only its colours are left, behind the content of a page. A new image
 * fades in over the previous one. The parent places it, and clips it if needed.
 * One made by `lib/cover-blur.ts` is blurred already: a live blur is slow, and shows when much else moves.
 * In CSS: the pages outside the duel do not load the animation library.
 */
export function Halo({ src, opacity, className }: HaloProps) {
  const [layers, setLayers] = useState<string[]>([]);
  if (src && !layers.includes(src)) setLayers([...layers, src].slice(-LAYERS));

  return layers.map((layer) => (
    <img
      key={layer}
      src={layer}
      alt=""
      data-slot="halo"
      style={{ opacity: layer === src ? opacity : 0 }}
      onTransitionEnd={() => layer !== src && setLayers((all) => all.filter((l) => l !== layer))}
      // Scaled up, so the edges faded by the blur fall outside.
      className={cn(
        "absolute inset-0 size-full scale-125 object-cover transition-opacity duration-600 ease-out-soft starting:opacity-0!",
        !layer.startsWith("data:") && "blur-[80px]",
        className,
      )}
    />
  ));
}
