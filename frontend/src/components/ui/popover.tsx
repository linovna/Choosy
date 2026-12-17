import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import type { ReactElement, ReactNode } from "react";

interface PopoverProps {
  /** Opens it on a click. */
  trigger: ReactElement;
  /** Names the panel for screen readers. */
  label: string;
  children: ReactNode;
}

/** A small panel under a button: settings that stay open while they change, or something to read. */
export function Popover({ trigger, label, children }: PopoverProps) {
  return (
    <PopoverPrimitive.Root>
      <PopoverPrimitive.Trigger render={trigger} />
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner className="z-50" align="end" sideOffset={8} collisionPadding={12}>
          <PopoverPrimitive.Popup
            aria-label={label}
            // The focus stays where it is after a click: the keys of the page go on working.
            initialFocus={(how) => how === "keyboard"}
            finalFocus={(how) => how === "keyboard"}
            className="w-72 origin-(--transform-origin) rounded-3xl bg-popover p-5 shadow-2xl ring-1 ring-foreground/10 duration-100 outline-none data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95"
          >
            {children}
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
