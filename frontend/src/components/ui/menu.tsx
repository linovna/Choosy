import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { cn } from "@/lib/cn";

export const Menu = MenuPrimitive.Root;
export const MenuTrigger = MenuPrimitive.Trigger;

export function MenuContent({ className, side = "bottom", ...props }: MenuPrimitive.Popup.Props & { side?: "top" | "bottom" }) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner className="z-50 outline-none" align="end" side={side} sideOffset={6}>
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
