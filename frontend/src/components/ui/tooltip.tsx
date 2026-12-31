import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { useRef, type ComponentProps, type ReactElement, type ReactNode, type RefObject } from "react";

interface TooltipProps {
  /** What the control does, in a few words. */
  content: ReactNode;
  side?: "top" | "bottom" | "right";
  /** What the arrow points at, when it is only a part of the control. */
  anchor?: RefObject<Element | null>;
  /** Opened by something else than the pointer or the keyboard, such as a finger. `onOpenChange` then says when it is over. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The control it explains: it keeps its own accessible name. */
  children: ReactElement;
}

/**
 * A white bubble that points at what it explains. For a few words of plain text, `data-tip` is enough: see `tips.tsx`.
 * Shown on hover or keyboard focus. It stays open through a click, so a toggle shows its new state. Not for a control
 * that opens a menu or a dialog: the focus they give back would reopen it.
 */
export function Tooltip({ content, side, anchor, open: isOpen, onOpenChange, children }: TooltipProps) {
  const hovered = useRef(false);
  return (
    <TooltipPrimitive.Root
      open={isOpen}
      onOpenChange={(open, details) => {
        // The duel page takes the focus off a clicked button: the pointer is still on it.
        if (!open && details.reason === "trigger-focus" && hovered.current) return details.cancel();
        onOpenChange?.(open);
      }}
    >
      <TooltipPrimitive.Trigger
        render={children}
        delay={300}
        closeOnClick={false}
        onPointerEnter={() => (hovered.current = true)}
        onPointerLeave={() => (hovered.current = false)}
      />
      <TooltipBubble side={side} anchor={anchor}>
        {content}
      </TooltipBubble>
    </TooltipPrimitive.Root>
  );
}

type Positioning = Pick<ComponentProps<typeof TooltipPrimitive.Positioner>, "side" | "anchor">;

/** The bubble itself. */
export function TooltipBubble({ side = "bottom", anchor, children }: Positioning & { children: ReactNode }) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Positioner className="z-50" side={side} anchor={anchor} sideOffset={10} collisionPadding={12}>
        <TooltipPrimitive.Popup className="max-w-64 origin-(--transform-origin) rounded-xl bg-foreground px-3.5 py-2.5 text-[0.8125rem] leading-snug font-medium wrap-break-word text-page shadow-2xl duration-100 data-instant:animate-none data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95">
          <TooltipPrimitive.Arrow className="size-3 rotate-45 rounded-[0.1875rem] bg-foreground data-[side=bottom]:-top-1 data-[side=left]:-right-1 data-[side=right]:-left-1 data-[side=top]:-bottom-1" />
          {children}
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  );
}

/** Two lines: what it is, then what there is to know about it. */
export function TooltipLines({ title, detail }: { title: ReactNode; detail?: ReactNode }) {
  return (
    <>
      <p className="font-semibold">{title}</p>
      {detail && <p className="text-page/70">{detail}</p>}
    </>
  );
}
