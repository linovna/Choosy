import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { blurCover, blurredCoverUrl } from "@/lib/cover-blur";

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
 * It is blurred once, by `lib/cover-blur.ts`: a live blur is computed again for each picture of the fade, and whenever it moves.
 * In CSS: the pages outside the duel do not load the animation library.
 */
export function Halo({ src, opacity, className }: HaloProps) {
  const [layers, setLayers] = useState<string[]>([]);
  const blurred = useBlurred(src);
  if (blurred && !layers.includes(blurred)) setLayers([...layers, blurred].slice(-LAYERS));
  // Until the new one is ready, the one before stays.
  const shown = src ? (blurred ?? layers.at(-1)) : undefined;

  return layers.map((layer) => (
    <img
      key={layer}
      src={layer}
      alt=""
      data-slot="halo"
      style={{ opacity: layer === shown ? opacity : 0 }}
      onTransitionEnd={() => layer !== shown && setLayers((all) => all.filter((l) => l !== layer))}
      // Scaled up, so the edges faded by the blur fall outside.
      className={cn(
        "absolute inset-0 size-full scale-125 object-cover transition-opacity duration-600 ease-out-soft starting:opacity-0!",
        !layer.startsWith("data:") && "blur-[80px]",
        className,
      )}
    />
  ));
}

/** The same image, blurred; itself if it cannot be read, for CSS to blur it. */
function useBlurred(src: string | null | undefined) {
  const [tried, setTried] = useState<string>();
  useEffect(() => {
    if (!src || blurredCoverUrl(src)) return;
    let isOld = false;
    void blurCover(src).then(() => !isOld && setTried(src));
    return () => {
      isOld = true;
    };
  }, [src]);
  return blurredCoverUrl(src) ?? (src && tried === src ? src : undefined);
}
