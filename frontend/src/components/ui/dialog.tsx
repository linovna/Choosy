import { t } from "@choosy/shared/i18n";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { ChevronLeftIcon, XIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { blurPage } from "@/lib/page-blur";

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  /** This is a second view of the window: the arrow before the title goes back to the first. */
  onBack?: () => void;
  /** "alertdialog" for a confirmation: a click outside does not dismiss it. */
  alert?: boolean;
  /** Room for two columns, from `md` up. It may change while the window is open, which then widens. */
  wide?: boolean;
  /** A quiet button next to the cross. */
  action?: ReactNode;
}

/** Darkens and blurs the page behind a window: see `lib/page-blur.ts`. */
export function DialogBackdrop() {
  return (
    <DialogPrimitive.Backdrop
      ref={blurPage}
      className="fixed inset-0 z-50 bg-black/70 duration-150 data-closed:animate-out data-closed:fade-out-0 data-open:animate-in data-open:fade-in-0"
    />
  );
}

export function Dialog({ open, onOpenChange, title, description, children, onBack, alert = false, wide = false, action }: DialogProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange} disablePointerDismissal={alert}>
      <DialogPrimitive.Portal>
        <DialogBackdrop />
        <DialogPrimitive.Popup
          role={alert ? "alertdialog" : "dialog"}
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-3xl bg-popover p-6 shadow-2xl ring-1 ring-foreground/10 duration-150 outline-none data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-nested-dialog-open:opacity-0",
            "overflow-x-hidden [transition:max-width_350ms_var(--ease-out-soft)]",
            wide && "md:max-w-3xl",
          )}
        >
          <div className="flex flex-col gap-2 pr-8">
            <div className="flex items-center gap-1">
              {onBack && (
                <Button variant="ghost" size="icon-sm" className="-my-1.5 -ml-2" onClick={onBack} aria-label={t("Back")} autoFocus>
                  <ChevronLeftIcon />
                </Button>
              )}
              <DialogPrimitive.Title className="text-xl leading-tight">{title}</DialogPrimitive.Title>
            </div>
            {description && (
              <DialogPrimitive.Description render={<div />} className="text-sm leading-relaxed text-muted-foreground">
                {description}
              </DialogPrimitive.Description>
            )}
          </div>
          {children}
          {action && <div className="absolute top-4 right-12">{action}</div>}
          {!alert && (
            <DialogPrimitive.Close
              render={<Button variant="ghost" size="icon-sm" className="absolute top-4 right-4" />}
              aria-label={t("Close")}
            >
              <XIcon />
            </DialogPrimitive.Close>
          )}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** A button alone is as wide as what is above it. */
export function DialogFooter({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex flex-col-reverse gap-2 sm:flex-row sm:justify-end *:only:w-full", className)} {...props} />;
}

interface ConfirmDialogProps extends Omit<DialogProps, "alert"> {
  confirmLabel: string;
  onConfirm: () => void;
  busy?: boolean;
  error?: string | null;
}

/** Confirmation of a destructive action. One that waits for the server stays open, with the error, when it fails. */
export function ConfirmDialog({ confirmLabel, onConfirm, busy, error, children, ...props }: ConfirmDialogProps) {
  return (
    <Dialog alert {...props}>
      {children}
      {error && <ErrorText>{error}</ErrorText>}
      <DialogFooter>
        <Button variant="secondary" onClick={() => props.onOpenChange(false)} disabled={busy}>
          {t("Cancel")}
        </Button>
        {/* A second click while it closes does nothing. */}
        <Button variant="destructive" onClick={() => props.open && onConfirm()} busy={busy}>
          {confirmLabel}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-xl bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
      {children}
    </p>
  );
}
