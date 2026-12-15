import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { useRef, type ReactElement, type ReactNode } from "react";

interface TooltipProps {
  /** What the control does, in a few words. */
  content: ReactNode;
  side?: "top" | "bottom";
  /** The control it explains: it keeps its own accessible name. */
  children: ReactElement;
}

/**
 * Explains an icon-only control on hover or keyboard focus. It stays open through a click, so a
 * toggle shows its new state. Not for a control that opens a menu or a dialog: the focus they give
 * back would reopen it.
 */
export function Tooltip({ content, side = "bottom", children }: TooltipProps) {
  const hovered = useRef(false);
  return (
    <TooltipPrimitive.Root
      onOpenChange={(open, details) => {
        // The duel page takes the focus off a clicked button: the pointer is still on it.
        if (!open && details.reason === "trigger-focus" && hovered.current) details.cancel();
      }}
    >
      <TooltipPrimitive.Trigger
        render={children}
        delay={300}
        closeOnClick={false}
        onPointerEnter={() => (hovered.current = true)}
        onPointerLeave={() => (hovered.current = false)}
      />
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Positioner className="z-50" side={side} sideOffset={8} collisionPadding={12}>
          <TooltipPrimitive.Popup className="max-w-64 origin-(--transform-origin) rounded-xl bg-popover px-3.5 py-2.5 text-[0.8125rem] leading-snug font-medium shadow-2xl ring-1 ring-foreground/10 duration-100 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95">
            {content}
          </TooltipPrimitive.Popup>
        </TooltipPrimitive.Positioner>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
