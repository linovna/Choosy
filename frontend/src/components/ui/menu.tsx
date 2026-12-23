import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { CheckIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export const Menu = MenuPrimitive.Root;
export const MenuTrigger = MenuPrimitive.Trigger;
export const MenuRadioGroup = MenuPrimitive.RadioGroup;

export function MenuContent({ className, side = "bottom", align = "end", ...props }: MenuPrimitive.Popup.Props & { side?: "top" | "bottom"; align?: "start" | "end" }) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner className="z-50 outline-none" align={align} side={side} sideOffset={6}>
        <MenuPrimitive.Popup
          className={cn(
            "min-w-44 origin-(--transform-origin) rounded-2xl bg-popover p-1.5 shadow-2xl ring-1 ring-foreground/10 duration-100 outline-none data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95",
            className as string,
          )}
          {...props}
        />
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
}

export function MenuItem({ className, destructive, ...props }: MenuPrimitive.Item.Props & { destructive?: boolean }) {
  return (
    <MenuPrimitive.Item
      className={cn(
        "flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium outline-none select-none data-highlighted:bg-foreground/10 [&_svg]:size-4 [&_svg]:text-muted-foreground",
        destructive && "text-destructive data-highlighted:bg-destructive/15 [&_svg]:text-destructive",
        className as string,
      )}
      {...props}
    />
  );
}

/** One of several, with a line that says what it is. The chosen one has a check. */
export function MenuChoice({ detail, children, ...props }: Omit<MenuPrimitive.RadioItem.Props, "className"> & { detail: ReactNode }) {
  return (
    <MenuPrimitive.RadioItem
      closeOnClick
      className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium outline-none select-none data-disabled:cursor-default data-disabled:opacity-50 data-highlighted:not-data-disabled:bg-foreground/10"
      {...props}
    >
      <span className="min-w-0 flex-1">
        {children}
        <span className="block text-xs font-normal text-muted-foreground">{detail}</span>
      </span>
      <MenuPrimitive.RadioItemIndicator>
        <CheckIcon className="size-4 text-primary-text" />
      </MenuPrimitive.RadioItemIndicator>
    </MenuPrimitive.RadioItem>
  );
}
