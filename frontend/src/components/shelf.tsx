import { t } from "@choosy/shared/i18n";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useRowPlace } from "@/components/places";
import { Button } from "@/components/ui/button";

/** Six covers across a laptop; on a phone, a part of the third one says that there are more. */
export const SHELF_ITEM = "w-36 shrink-0 snap-start sm:w-40 xl:w-[calc((100%-6.25rem)/6)]";

interface ShelfProps {
  title: string;
  /** Next to the arrows. */
  action?: ReactNode;
  /** `<li>` in `SHELF_ITEM`. */
  children: ReactNode;
}

/** One line of covers, which scrolls sideways: with a finger, or with the arrows, shown when there is more to see. */
export function Shelf({ title, action, children }: ShelfProps) {
  const row = useRef<HTMLUListElement>(null);
  const inPlace = useRowPlace(title);
  const found = useCallback(
    (list: HTMLUListElement | null) => {
      row.current = list;
      return inPlace(list);
    },
    [inPlace],
  );
  const [more, setMore] = useState({ before: false, after: false });
  const look = () => {
    const { current } = row;
    if (!current) return;
    const before = current.scrollLeft > 4;
    const after = current.scrollLeft + current.clientWidth < current.scrollWidth - 4;
    setMore((shown) => (shown.before === before && shown.after === after ? shown : { before, after }));
  };
  // Also when the items change, or the window.
  useLayoutEffect(() => {
    look();
    window.addEventListener("resize", look);
    return () => window.removeEventListener("resize", look);
  }, [children]);
  const turn = (way: 1 | -1) => row.current?.scrollBy({ left: way * row.current.clientWidth, behavior: "smooth" });

  return (
    <section aria-label={title} className="mb-9">
      <div className="mb-4 flex min-h-8 items-center justify-between gap-4">
        <h2 className="text-xl sm:text-2xl">{title}</h2>
        <div className="flex items-center gap-1">
          {action}
          {(more.before || more.after) && (
            <div className="flex pointer-coarse:hidden">
              <Button variant="ghost" size="icon-sm" aria-label={t("Previous")} disabled={!more.before} onClick={() => turn(-1)}>
                <ChevronLeftIcon />
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label={t("Next")} disabled={!more.after} onClick={() => turn(1)}>
                <ChevronRightIcon />
              </Button>
            </div>
          )}
        </div>
      </div>
      <ul
        ref={found}
        onScroll={look}
        // Room for the focus ring, which the scroll would cut.
        className="-mx-4 -my-1 flex snap-x scroll-px-4 gap-5 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:-mx-1 sm:scroll-px-1 sm:px-1"
      >
        {children}
      </ul>
    </section>
  );
}
