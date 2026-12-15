import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { useId } from "react";

interface SwitchFieldProps {
  label: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

export function SwitchField({ label, description, checked, onCheckedChange }: SwitchFieldProps) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-6">
      <div>
        <p id={id} className="text-sm font-medium">
          {label}
        </p>
        {description && (
          <p id={`${id}-d`} className="text-sm text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      <SwitchPrimitive.Root
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-labelledby={id}
        aria-describedby={description && `${id}-d`}
        className="flex h-7 w-12 shrink-0 cursor-pointer rounded-full bg-elevated p-1 transition-colors data-checked:bg-primary"
      >
        <SwitchPrimitive.Thumb className="size-5 rounded-full bg-foreground transition-transform duration-200 ease-out-soft data-checked:translate-x-5" />
      </SwitchPrimitive.Root>
    </div>
  );
}
