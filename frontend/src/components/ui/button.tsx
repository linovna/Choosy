import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircleIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-transparent font-semibold whitespace-nowrap transition duration-150 select-none active:not-disabled:scale-[0.97] disabled:opacity-45 aria-busy:cursor-progress [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[1.15em]",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary-hover",
        light: "bg-foreground text-page hover:bg-foreground/85",
        secondary: "bg-foreground/10 text-foreground hover:bg-foreground/15",
        outline: "border-input text-foreground hover:border-foreground/40 hover:bg-foreground/5",
        ghost: "text-muted-foreground hover:bg-foreground/10 hover:text-foreground aria-expanded:bg-foreground/10 aria-expanded:text-foreground",
        destructive: "bg-destructive/15 text-destructive hover:bg-destructive/25",
      },
      size: {
        sm: "h-8 px-3.5 text-[0.8125rem]",
        md: "h-10 px-5 text-sm",
        lg: "h-12 px-7 text-base",
        "icon-sm": "size-8 text-base",
        icon: "size-10 text-lg",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    /** Action in progress: spinner, clicks ignored, focus kept on the button. */
    busy?: boolean;
  };

export function Button({ className, variant, size, busy = false, disabled, children, ...props }: ButtonProps) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className as string)}
      disabled={disabled || busy}
      focusableWhenDisabled={busy}
      aria-busy={busy || undefined}
      {...props}
    >
      {busy && <LoaderCircleIcon data-slot="spinner" className="animate-spin" aria-hidden />}
      {/* A round button only has room for one icon: the spinner takes its place. */}
      {!(busy && size?.startsWith("icon")) && children}
    </ButtonPrimitive>
  );
}
