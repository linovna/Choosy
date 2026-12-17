import { Field as FieldPrimitive } from "@base-ui/react/field";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface FieldProps extends Omit<FieldPrimitive.Control.Props, "className"> {
  label: string;
  hint?: ReactNode;
  error?: ReactNode;
  /** The label is a question, asked alone. */
  large?: boolean;
  className?: string;
}

/** The box of a field, also for what opens from a form and stands among its fields. */
export const FIELD_BOX =
  "h-11 w-full rounded-xl border border-input bg-page/60 px-3.5 text-base transition-colors hover:border-foreground/35 sm:text-sm";

/** Labelled text input. The browser checks the constraints (required, type, minLength). */
export function Field({ label, hint, error, large, className, name, ...props }: FieldProps) {
  return (
    <FieldPrimitive.Root name={name} invalid={error ? true : undefined} className={cn("flex flex-col", large ? "gap-3" : "gap-1.5", className)}>
      <FieldPrimitive.Label className={large ? "font-display text-xl leading-7 font-extrabold tracking-tight" : "text-sm font-medium"}>{label}</FieldPrimitive.Label>
      <FieldPrimitive.Control
        className={cn(FIELD_BOX, "placeholder:text-muted-foreground focus:border-primary-text focus:outline-none data-invalid:border-destructive")}
        {...props}
      />
      {error ? (
        <FieldPrimitive.Error match className="text-sm text-destructive" role="alert">
          {error}
        </FieldPrimitive.Error>
      ) : (
        hint && <FieldPrimitive.Description className="text-sm text-muted-foreground">{hint}</FieldPrimitive.Description>
      )}
    </FieldPrimitive.Root>
  );
}
