import { MusicIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";

export function Cover({ src, className }: { src: string | null; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  return (
    // A browser that moves through pages with a text cursor (F7) would draw it on the edge of the picture.
    <div className={cn("relative aspect-square shrink-0 overflow-hidden rounded-cover bg-muted caret-transparent select-none", className)}>
      {src && src !== broken ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          draggable={false}
          onError={() => setBroken(src)}
          className="size-full object-cover"
        />
      ) : (
        <MusicIcon className="absolute inset-0 m-auto size-1/3 text-muted-foreground/60" aria-hidden />
      )}
    </div>
  );
}
